// An MCP server for Site Kit Cloud, so AI apps can read the Site Kit stats of every site the
// signed-in person can see, through one connection.
//
// The cloud is its own OAuth authorization server, and sign-in is the same Google sign-in as the
// web app:
// 1. An AI app registers itself at /oauth/register (dynamic client registration).
// 2. It sends the person to /oauth/authorize. They sign in with Google if they aren't already,
//    then allow the app.
// 3. The app trades the code for tokens at /oauth/token, with PKCE.
// 4. It calls /mcp with the access token. Each tool runs as the person, with the same per-site
//    assertions the web app uses.
//
// Client IDs, codes and tokens aren't stored. They are signed with SESSION_SECRET, so they stay
// valid across restarts as long as the secret stays the same.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const PROTOCOL_VERSIONS = [ '2025-11-25', '2025-06-18', '2025-03-26' ];
const SCOPE = 'sites:read';
const CODE_LIFETIME = 60;
const ACCESS_TOKEN_LIFETIME = 60 * 60;
const REFRESH_TOKEN_LIFETIME = 30 * 24 * 60 * 60;
const DATE_RANGES = [ 7, 14, 28, 90 ];

const SERVICE_NAMES = {
	'search-console': 'Search Console',
	'analytics-4': 'Analytics',
	'pagespeed-insights': 'PageSpeed Insights',
	adsense: 'AdSense',
	ads: 'Ads',
	tagmanager: 'Tag Manager',
	'reader-revenue-manager': 'Reader Revenue Manager',
	'sign-in-with-google': 'Sign in with Google',
};

const METRICS = {
	visitors: { label: 'Visitors', service: 'Analytics' },
	pageviews: { label: 'Page views', service: 'Analytics' },
	clicks: { label: 'Search clicks', service: 'Search Console' },
	impressions: { label: 'Search impressions', service: 'Search Console' },
};

function now() {
	return Math.floor( Date.now() / 1000 );
}

function base64url( buffer ) {
	return Buffer.from( buffer ).toString( 'base64url' );
}

function safeEqual( a, b ) {
	const bufferA = Buffer.from( String( a ) );
	const bufferB = Buffer.from( String( b ) );
	return bufferA.length === bufferB.length && timingSafeEqual( bufferA, bufferB );
}

function isRedirectURI( value ) {
	try {
		const url = new URL( value );
		const loopback = [ 'localhost', '127.0.0.1', '[::1]' ].includes( url.hostname );
		return ! url.hash && ( url.protocol === 'https:' || ( url.protocol === 'http:' && loopback ) );
	} catch {
		return false;
	}
}

export function createMCP( {
	secret,
	publicURL,
	getSession,
	discoverSites,
	fetchStats,
	statsRanges,
	isDemoSite = () => false,
	siteReport,
	renderConsent,
	readBody,
	send,
	sendJSON,
	redirect,
} ) {
	/*
	 * Signed values: client IDs, codes and tokens.
	 */

	function seal( purpose, data ) {
		const payload = base64url( JSON.stringify( data ) );
		const signature = createHmac( 'sha256', secret )
			.update( `mcp-${ purpose }:${ payload }` )
			.digest( 'base64url' );
		return `${ payload }.${ signature }`;
	}

	function unseal( purpose, value ) {
		const [ payload, signature, extra ] = String( value || '' ).split( '.' );
		const expected = createHmac( 'sha256', secret )
			.update( `mcp-${ purpose }:${ payload }` )
			.digest( 'base64url' );

		if ( ! payload || extra !== undefined || ! safeEqual( signature, expected ) ) {
			return null;
		}

		const data = JSON.parse( Buffer.from( payload, 'base64url' ).toString( 'utf8' ) );
		return data.exp && data.exp < now() ? null : data;
	}

	// A short, stable reference to a client, so tokens don't carry the whole client ID.
	function clientRef( clientID ) {
		return createHash( 'sha256' ).update( clientID ).digest( 'base64url' ).slice( 0, 16 );
	}

	// Codes can be used once. They expire after a minute, so this keeps only the codes used in the
	// last minute.
	const usedCodes = new Map();

	function useCode( code ) {
		for ( const [ key, exp ] of usedCodes ) {
			if ( exp < now() ) {
				usedCodes.delete( key );
			}
		}
		if ( usedCodes.has( code ) ) {
			return false;
		}
		usedCodes.set( code, now() + CODE_LIFETIME );
		return true;
	}

	/*
	 * OAuth.
	 */

	function urls( req ) {
		const base = publicURL( req );
		return {
			base,
			resource: `${ base }/mcp`,
			resourceMetadata: `${ base }/.well-known/oauth-protected-resource`,
		};
	}

	function protectedResourceMetadata( req, res ) {
		const { base, resource } = urls( req );
		sendJSON( res, 200, {
			resource,
			authorization_servers: [ base ],
			scopes_supported: [ SCOPE ],
			bearer_methods_supported: [ 'header' ],
			resource_name: 'Site Kit Cloud',
		} );
	}

	function authorizationServerMetadata( req, res ) {
		const { base } = urls( req );
		sendJSON( res, 200, {
			issuer: base,
			authorization_endpoint: `${ base }/oauth/authorize`,
			token_endpoint: `${ base }/oauth/token`,
			registration_endpoint: `${ base }/oauth/register`,
			scopes_supported: [ SCOPE ],
			response_types_supported: [ 'code' ],
			grant_types_supported: [ 'authorization_code', 'refresh_token' ],
			token_endpoint_auth_methods_supported: [ 'none' ],
			code_challenge_methods_supported: [ 'S256' ],
		} );
	}

	// Dynamic client registration. Anyone can register; the person still has to allow each app.
	async function register( req, res ) {
		let body;
		try {
			body = JSON.parse( ( await readBody( req ) )?.toString( 'utf8' ) || '{}' );
		} catch {
			return sendJSON( res, 400, { error: 'invalid_client_metadata' } );
		}

		const redirectURIs = body.redirect_uris;

		if (
			! Array.isArray( redirectURIs ) ||
			! redirectURIs.length ||
			! redirectURIs.every( isRedirectURI )
		) {
			return sendJSON( res, 400, {
				error: 'invalid_redirect_uri',
				error_description: 'Redirect URIs must use HTTPS, or HTTP on localhost.',
			} );
		}

		const name = String( body.client_name || 'An AI app' ).slice( 0, 100 );
		const issuedAt = now();
		const clientID = seal( 'client', { redirect_uris: redirectURIs, name, iat: issuedAt } );

		sendJSON( res, 201, {
			client_id: clientID,
			client_id_issued_at: issuedAt,
			client_name: name,
			redirect_uris: redirectURIs,
			grant_types: [ 'authorization_code', 'refresh_token' ],
			response_types: [ 'code' ],
			token_endpoint_auth_method: 'none',
		} );
	}

	// Checks an authorization request. Errors that can't safely go back to the app are shown here.
	function parseAuthorization( req, params ) {
		const { resource } = urls( req );
		const client = unseal( 'client', params.get( 'client_id' ) );
		const redirectURI = params.get( 'redirect_uri' ) || client?.redirect_uris[ 0 ];

		if ( ! client ) {
			return { fatal: 'This app isn\'t registered with Site Kit Cloud.' };
		}
		if ( ! client.redirect_uris.includes( redirectURI ) ) {
			return { fatal: 'This app gave a redirect URL it didn\'t register.' };
		}

		const request = {
			clientID: params.get( 'client_id' ),
			clientName: client.name,
			redirectURI,
			state: params.get( 'state' ) || '',
			codeChallenge: params.get( 'code_challenge' ) || '',
		};

		const requested = params.get( 'resource' );

		if ( params.get( 'response_type' ) !== 'code' ) {
			return { ...request, error: 'unsupported_response_type' };
		}
		if ( params.get( 'code_challenge_method' ) !== 'S256' || ! request.codeChallenge ) {
			return { ...request, error: 'invalid_request', description: 'PKCE with S256 is required.' };
		}
		if ( requested && requested.replace( /\/+$/, '' ) !== resource ) {
			return { ...request, error: 'invalid_target' };
		}

		return request;
	}

	function redirectToClient( res, request, params ) {
		const url = new URL( request.redirectURI );
		for ( const [ key, value ] of Object.entries( params ) ) {
			url.searchParams.set( key, value );
		}
		if ( request.state ) {
			url.searchParams.set( 'state', request.state );
		}
		redirect( res, url.toString() );
	}

	async function authorize( req, res, url ) {
		const { base } = urls( req );
		const isPost = req.method === 'POST';
		const params = isPost
			? new URLSearchParams( ( await readBody( req ) )?.toString( 'utf8' ) || '' )
			: url.searchParams;
		const request = parseAuthorization( req, params );

		if ( request.fatal ) {
			return send( res, 400, request.fatal, 'text/plain; charset=utf-8' );
		}
		if ( request.error ) {
			return redirectToClient( res, request, {
				error: request.error,
				...( request.description && { error_description: request.description } ),
			} );
		}

		const session = getSession( req );

		if ( ! session ) {
			return redirect( res, `/login?next=${ encodeURIComponent( url.pathname + url.search ) }` );
		}

		if ( ! isPost ) {
			return send(
				res,
				200,
				renderConsent( {
					session,
					clientName: request.clientName,
					redirectHost: new URL( request.redirectURI ).host,
					fields: Object.fromEntries( params ),
				} )
			);
		}

		// The session cookie is SameSite=Lax, so other sites can't post this form as the person. Checking
		// the Origin header rejects such posts as well.
		if ( req.headers.origin && req.headers.origin !== base ) {
			return send( res, 403, 'Forbidden', 'text/plain' );
		}

		if ( params.get( 'decision' ) !== 'allow' ) {
			return redirectToClient( res, request, { error: 'access_denied' } );
		}

		const code = seal( 'code', {
			email: session.email,
			client: clientRef( request.clientID ),
			redirect_uri: request.redirectURI,
			challenge: request.codeChallenge,
			exp: now() + CODE_LIFETIME,
		} );

		console.log( `MCP: ${ session.email } allowed ${ request.clientName }` );
		redirectToClient( res, request, { code, iss: base } );
	}

	function issueTokens( req, res, email, client ) {
		const { resource } = urls( req );
		sendJSON( res, 200, {
			access_token: seal( 'access', {
				email,
				client,
				aud: resource,
				exp: now() + ACCESS_TOKEN_LIFETIME,
			} ),
			token_type: 'Bearer',
			expires_in: ACCESS_TOKEN_LIFETIME,
			refresh_token: seal( 'refresh', { email, client, exp: now() + REFRESH_TOKEN_LIFETIME } ),
			scope: SCOPE,
		} );
	}

	async function token( req, res ) {
		const raw = ( await readBody( req ) )?.toString( 'utf8' ) || '';
		const params = req.headers[ 'content-type' ]?.includes( 'application/json' )
			? new URLSearchParams( JSON.parse( raw || '{}' ) )
			: new URLSearchParams( raw );
		const clientID = params.get( 'client_id' );
		const fail = ( error, description ) =>
			sendJSON( res, 400, { error, ...( description && { error_description: description } ) } );

		if ( ! unseal( 'client', clientID ) ) {
			return sendJSON( res, 401, { error: 'invalid_client' } );
		}

		const client = clientRef( clientID );

		if ( params.get( 'grant_type' ) === 'authorization_code' ) {
			const code = unseal( 'code', params.get( 'code' ) );
			const verifier = params.get( 'code_verifier' ) || '';
			const challenge = base64url( createHash( 'sha256' ).update( verifier ).digest() );

			if (
				! code ||
				code.client !== client ||
				code.redirect_uri !== ( params.get( 'redirect_uri' ) || code.redirect_uri ) ||
				! safeEqual( challenge, code.challenge ) ||
				! useCode( params.get( 'code' ) )
			) {
				return fail( 'invalid_grant' );
			}

			return issueTokens( req, res, code.email, client );
		}

		if ( params.get( 'grant_type' ) === 'refresh_token' ) {
			const refresh = unseal( 'refresh', params.get( 'refresh_token' ) );

			if ( ! refresh || refresh.client !== client ) {
				return fail( 'invalid_grant' );
			}

			return issueTokens( req, res, refresh.email, client );
		}

		fail( 'unsupported_grant_type' );
	}

	/*
	 * Tools.
	 */

	function change( { current, previous } ) {
		return previous ? Math.round( ( ( current - previous ) / previous ) * 1000 ) / 10 : null;
	}

	function describeStats( stats ) {
		return Object.fromEntries(
			Object.entries( METRICS ).map( ( [ key, { service } ] ) => [
				key,
				stats[ key ]
					? { ...stats[ key ], changePercent: change( stats[ key ] ) }
					: { unavailable: `${ service } isn't connected or its report failed.` },
			] )
		);
	}

	function describeSite( site ) {
		return {
			id: site.id,
			name: site.name,
			url: site.homeURL,
			// Demo sites show generated Analytics and Search Console numbers. See demo-data.mjs.
			...( isDemoSite( site ) && { sampleData: true } ),
		};
	}

	function describePeriod( days ) {
		const { startDate, endDate, compareStartDate, compareEndDate } = statsRanges( days );
		return {
			days,
			period: { startDate, endDate },
			comparedWith: { startDate: compareStartDate, endDate: compareEndDate },
		};
	}

	function parseDays( value ) {
		return DATE_RANGES.includes( value ) ? value : 28;
	}

	function findSite( sites, query ) {
		const wanted = String( query || '' ).trim().toLowerCase().replace( /\/+$/, '' );
		const host = ( site ) => new URL( site.homeURL ).host.toLowerCase();

		return sites.find(
			( site ) =>
				site.id.toLowerCase() === wanted ||
				site.homeURL.toLowerCase().replace( /\/+$/, '' ) === wanted ||
				host( site ) === wanted.replace( /^https?:\/\//, '' ) ||
				site.name.toLowerCase() === wanted
		);
	}

	function noSiteMessage( sites, query ) {
		return `No site matches "${ query }". Sites you can see: ${
			sites.map( ( item ) => `${ item.name } (${ item.homeURL })` ).join( ', ' ) || 'none'
		}.`;
	}

	// The site the input names, or every site when it names none.
	async function resolveSites( email, query ) {
		const sites = await discoverSites( email );

		if ( query === undefined || query === null || String( query ).trim() === '' ) {
			return sites;
		}

		const site = findSite( sites, query );
		if ( ! site ) {
			throw new Error( noSiteMessage( sites, query ) );
		}
		return [ site ];
	}

	const SERVICES = {
		analytics: { slug: 'analytics-4', name: 'Analytics' },
		'search-console': { slug: 'search-console', name: 'Search Console' },
		adsense: { slug: 'adsense', name: 'AdSense' },
		pagespeed: { slug: 'pagespeed-insights', name: 'PageSpeed Insights' },
	};

	const MAX_ROWS = 100;

	function parseLimit( value, fallback ) {
		const limit = Number( value );
		return Number.isInteger( limit ) && limit > 0 ? Math.min( limit, MAX_ROWS ) : fallback;
	}

	// The period a report covers, for tools that don't compare with the period before.
	function describeReportPeriod( days ) {
		const { startDate, endDate } = statsRanges( days );
		return { days, period: { startDate, endDate } };
	}

	function reportDates( days ) {
		const { startDate, endDate } = statsRanges( days );
		return { startDate, endDate };
	}

	function round( value, digits = 1 ) {
		const factor = 10 ** digits;
		return Math.round( Number( value ) * factor ) / factor;
	}

	// Runs a report on each site, and notes the sites where the service isn't connected or fails.
	async function perSite( email, query, service, run ) {
		const sites = await resolveSites( email, query );

		return Promise.all(
			sites.map( async ( site ) => {
				const module = site.modules?.find( ( item ) => item.slug === SERVICES[ service ].slug );

				if ( site.modules && ! module?.connected ) {
					return { ...describeSite( site ), unavailable: `${ SERVICES[ service ].name } isn't connected on this site.` };
				}

				try {
					return { ...describeSite( site ), ...( await run( site ) ) };
				} catch ( reportError ) {
					return { ...describeSite( site ), unavailable: reportError.message };
				}
			} )
		);
	}

	// An Analytics report's rows as objects keyed by dimension and metric names.
	function analyticsRows( report, dimensions, metrics ) {
		const dimensionNames = report.dimensionHeaders?.map( ( header ) => header.name ) || dimensions;
		const metricNames = report.metricHeaders?.map( ( header ) => header.name ) || metrics;

		return ( report.rows || [] ).map( ( item ) => ( {
			...Object.fromEntries(
				dimensionNames.map( ( name, index ) => [ name, item.dimensionValues?.[ index ]?.value ] )
			),
			...Object.fromEntries(
				metricNames.map( ( name, index ) => [ name, round( item.metricValues?.[ index ]?.value ?? 0, 4 ) ] )
			),
		} ) );
	}

	function analyticsTotals( report, metrics ) {
		const metricNames = report.metricHeaders?.map( ( header ) => header.name ) || metrics;
		const totals = report.totals?.[ 0 ]?.metricValues;
		return totals
			? Object.fromEntries( metricNames.map( ( name, index ) => [ name, round( totals[ index ]?.value ?? 0, 4 ) ] ) )
			: undefined;
	}

	function searchRows( rows, dimensions ) {
		return ( Array.isArray( rows ) ? rows : [] ).map( ( item ) => ( {
			...Object.fromEntries( dimensions.map( ( name, index ) => [ name, item.keys?.[ index ] ] ) ),
			clicks: item.clicks,
			impressions: item.impressions,
			ctrPercent: round( item.ctr * 100 ),
			position: round( item.position ),
		} ) );
	}

	// AdSense reports come as headers and rows of cells.
	function adsenseRows( report ) {
		const names = ( report.headers || [] ).map( ( header ) => header.name );
		const toObject = ( cells = [] ) =>
			Object.fromEntries(
				names.map( ( name, index ) => {
					const value = cells[ index ]?.value;
					return [ name, value !== undefined && value !== '' && ! isNaN( value ) ? Number( value ) : value ];
				} )
			);
		return {
			rows: ( report.rows || [] ).map( ( item ) => toObject( item.cells ) ),
			totals: report.totals ? toObject( report.totals.cells ) : undefined,
			currency: report.headers?.find( ( header ) => header.currencyCode )?.currencyCode,
		};
	}

	// PageSpeed results take a while, so they are kept for half an hour.
	const PAGE_SPEED_CACHE_TIME = 30 * 60 * 1000;
	const pageSpeedCache = new Map();

	const LAB_AUDITS = {
		largestContentfulPaint: 'largest-contentful-paint',
		firstContentfulPaint: 'first-contentful-paint',
		cumulativeLayoutShift: 'cumulative-layout-shift',
		totalBlockingTime: 'total-blocking-time',
		speedIndex: 'speed-index',
	};

	const FIELD_METRICS = {
		largestContentfulPaint: [ 'LARGEST_CONTENTFUL_PAINT_MS', ( value ) => `${ round( value / 1000 ) } s` ],
		interactionToNextPaint: [ 'INTERACTION_TO_NEXT_PAINT', ( value ) => `${ value } ms` ],
		cumulativeLayoutShift: [ 'CUMULATIVE_LAYOUT_SHIFT_SCORE', ( value ) => String( value / 100 ) ],
	};

	function describePageSpeed( result ) {
		const lighthouse = result.lighthouseResult || {};
		const field = result.loadingExperience?.metrics;

		return {
			performanceScore: lighthouse.categories?.performance?.score !== undefined
				? Math.round( lighthouse.categories.performance.score * 100 )
				: null,
			lab: Object.fromEntries(
				Object.entries( LAB_AUDITS ).map( ( [ key, audit ] ) => [
					key,
					lighthouse.audits?.[ audit ]?.displayValue ?? null,
				] )
			),
			// Field data comes from real visits in the Chrome UX Report, when Google has enough of them.
			field: field
				? {
						overall: result.loadingExperience.overall_category,
						...Object.fromEntries(
							Object.entries( FIELD_METRICS )
								.filter( ( [ , [ name ] ] ) => field[ name ] )
								.map( ( [ key, [ name, format ] ] ) => [
									key,
									{ value: format( field[ name ].percentile ), rating: field[ name ].category },
								] )
						),
				  }
				: 'Not enough real-world visits for field data.',
		};
	}

	const SITE_SCHEMA = {
		type: 'string',
		description: 'The site\'s ID, URL, domain or name, as list_sites gives them.',
	};

	const OPTIONAL_SITE_SCHEMA = {
		...SITE_SCHEMA,
		description: `${ SITE_SCHEMA.description } Leave it out to get every site.`,
	};

	const DAYS_SCHEMA = {
		type: 'integer',
		enum: DATE_RANGES,
		default: 28,
		description:
			'How many days to cover, up to yesterday. Each period is compared with the same number of days before it.',
	};

	const TOOLS = [
		{
			name: 'list_sites',
			title: 'List sites',
			description:
				'Lists every site the signed-in person can see in Site Kit, with the Google services each one has connected.',
			inputSchema: { type: 'object', properties: {}, additionalProperties: false },
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email ) {
				const sites = await discoverSites( email );
				return {
					sites: sites.map( ( site ) => ( {
						...describeSite( site ),
						services: site.modules
							? {
									connected: site.modules
										.filter( ( module ) => module.connected && SERVICE_NAMES[ module.slug ] )
										.map( ( module ) => SERVICE_NAMES[ module.slug ] ),
									notConnected: site.modules
										.filter( ( module ) => ! module.connected && SERVICE_NAMES[ module.slug ] )
										.map( ( module ) => SERVICE_NAMES[ module.slug ] ),
							  }
							: { unavailable: 'Couldn\'t load this site\'s services.' },
					} ) ),
				};
			},
		},
		{
			name: 'get_sites_overview',
			title: 'Get an overview of all sites',
			description:
				'Gets the headline Site Kit numbers for every site, and their totals: visitors and page views from Google Analytics, search clicks and impressions from Search Console. Each number has the previous period and the change in percent. Use it to compare sites or to answer questions about all of them.',
			inputSchema: {
				type: 'object',
				properties: { days: DAYS_SCHEMA },
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { days } ) {
				days = parseDays( days );
				const sites = await discoverSites( email );
				const results = await Promise.all(
					sites.map( async ( site ) => ( { site, stats: await fetchStats( site, email, days ) } ) )
				);
				const totals = Object.fromEntries(
					Object.keys( METRICS ).map( ( key ) => {
						const available = results.filter( ( { stats } ) => stats[ key ] );
						const total = {
							current: available.reduce( ( sum, { stats } ) => sum + stats[ key ].current, 0 ),
							previous: available.reduce( ( sum, { stats } ) => sum + stats[ key ].previous, 0 ),
						};
						return [ key, { ...total, changePercent: change( total ), sites: available.length } ];
					} )
				);

				return {
					...describePeriod( days ),
					totals,
					sites: results.map( ( { site, stats } ) => ( {
						...describeSite( site ),
						metrics: describeStats( stats ),
					} ) ),
				};
			},
		},
		{
			name: 'get_site_stats',
			title: 'Get a site\'s stats',
			description:
				'Gets the headline Site Kit numbers for one site: visitors and page views from Google Analytics, search clicks and impressions from Search Console, each with the previous period and the change in percent.',
			inputSchema: {
				type: 'object',
				properties: {
					site: {
						type: 'string',
						description: 'The site\'s ID, URL, domain or name, as list_sites gives them.',
					},
					days: DAYS_SCHEMA,
				},
				required: [ 'site' ],
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { site: query, days } ) {
				days = parseDays( days );
				const sites = await discoverSites( email );
				const site = findSite( sites, query );

				if ( ! site ) {
					throw new Error( noSiteMessage( sites, query ) );
				}

				return {
					site: describeSite( site ),
					...describePeriod( days ),
					metrics: describeStats( await fetchStats( site, email, days ) ),
				};
			},
		},
		{
			name: 'get_top_queries',
			title: 'Get top search queries',
			description:
				'Gets the Google Search queries that brought the most clicks, from Search Console: clicks, impressions, click-through rate and average position. Leave out site to get every site\'s top queries.',
			inputSchema: {
				type: 'object',
				properties: {
					site: OPTIONAL_SITE_SCHEMA,
					days: DAYS_SCHEMA,
					limit: { type: 'integer', minimum: 1, maximum: MAX_ROWS, default: 10 },
				},
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { site, days, limit } ) {
				days = parseDays( days );
				return {
					...describeReportPeriod( days ),
					sites: await perSite( email, site, 'search-console', async ( item ) => ( {
						queries: searchRows(
							await siteReport( item, email, 'search-console', {
								...reportDates( days ),
								dimensions: 'query',
								limit: parseLimit( limit, 10 ),
							} ),
							[ 'query' ]
						),
					} ) ),
				};
			},
		},
		{
			name: 'get_top_pages',
			title: 'Get top pages',
			description:
				'Gets the most viewed pages, from Google Analytics: path, title, page views and visitors. Leave out site to get every site\'s top pages.',
			inputSchema: {
				type: 'object',
				properties: {
					site: OPTIONAL_SITE_SCHEMA,
					days: DAYS_SCHEMA,
					limit: { type: 'integer', minimum: 1, maximum: MAX_ROWS, default: 10 },
				},
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { site, days, limit } ) {
				days = parseDays( days );
				return {
					...describeReportPeriod( days ),
					sites: await perSite( email, site, 'analytics', async ( item ) => {
						const report = await siteReport( item, email, 'analytics', {
							...reportDates( days ),
							dimensions: [ { name: 'pagePath' }, { name: 'pageTitle' } ],
							metrics: [ { name: 'screenPageViews' }, { name: 'totalUsers' } ],
							orderby: [ { metric: { metricName: 'screenPageViews' }, desc: true } ],
							limit: parseLimit( limit, 10 ),
						} );
						return {
							pages: analyticsRows( report, [ 'pagePath', 'pageTitle' ], [ 'screenPageViews', 'totalUsers' ] ).map(
								( row ) => ( {
									path: row.pagePath,
									title: row.pageTitle,
									pageViews: row.screenPageViews,
									visitors: row.totalUsers,
								} )
							),
						};
					} ),
				};
			},
		},
		{
			name: 'get_traffic_sources',
			title: 'Get traffic sources',
			description:
				'Gets where visitors came from, from Google Analytics: channels such as Organic Search, Direct and Referral, with visitors, sessions and each channel\'s share of visitors. Leave out site to get every site.',
			inputSchema: {
				type: 'object',
				properties: { site: OPTIONAL_SITE_SCHEMA, days: DAYS_SCHEMA },
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { site, days } ) {
				days = parseDays( days );
				return {
					...describeReportPeriod( days ),
					sites: await perSite( email, site, 'analytics', async ( item ) => {
						const report = await siteReport( item, email, 'analytics', {
							...reportDates( days ),
							dimensions: [ { name: 'sessionDefaultChannelGrouping' } ],
							metrics: [ { name: 'totalUsers' }, { name: 'sessions' } ],
							orderby: [ { metric: { metricName: 'totalUsers' }, desc: true } ],
							limit: 10,
						} );
						const rows = analyticsRows( report, [ 'sessionDefaultChannelGrouping' ], [ 'totalUsers', 'sessions' ] );
						const total = rows.reduce( ( sum, row ) => sum + row.totalUsers, 0 );
						return {
							channels: rows.map( ( row ) => ( {
								channel: row.sessionDefaultChannelGrouping,
								visitors: row.totalUsers,
								sessions: row.sessions,
								sharePercent: total ? round( ( row.totalUsers / total ) * 100 ) : 0,
							} ) ),
						};
					} ),
				};
			},
		},
		{
			name: 'run_analytics_report',
			title: 'Run a Google Analytics report',
			description:
				'Runs a Google Analytics 4 report through Site Kit for one site, for anything the other tools don\'t cover. Takes GA4 Data API metric and dimension names. Common metrics: totalUsers, newUsers, activeUsers, sessions, screenPageViews, engagementRate, averageSessionDuration, bounceRate, keyEvents, eventCount. Common dimensions: date, pagePath, pageTitle, sessionDefaultChannelGrouping, sessionSource, sessionMedium, country, city, deviceCategory, browser, newVsReturning, eventName.',
			inputSchema: {
				type: 'object',
				properties: {
					site: SITE_SCHEMA,
					metrics: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 10 },
					dimensions: { type: 'array', items: { type: 'string' }, maxItems: 5, default: [] },
					days: DAYS_SCHEMA,
					dimensionFilters: {
						type: 'object',
						description:
							'Optional. Keeps rows whose dimension matches, as { dimensionName: value } or { dimensionName: [ value, … ] }.',
						additionalProperties: true,
					},
					orderBy: {
						type: 'object',
						description: 'Optional. Sorts rows by a metric or dimension.',
						properties: {
							metric: { type: 'string' },
							dimension: { type: 'string' },
							desc: { type: 'boolean', default: true },
						},
						additionalProperties: false,
					},
					limit: { type: 'integer', minimum: 1, maximum: MAX_ROWS, default: 20 },
				},
				required: [ 'site', 'metrics' ],
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { site, metrics, dimensions = [], days, dimensionFilters, orderBy, limit } ) {
				days = parseDays( days );
				const [ result ] = await perSite( email, site, 'analytics', async ( item ) => {
					const report = await siteReport( item, email, 'analytics', {
						...reportDates( days ),
						metrics: metrics.map( ( name ) => ( { name } ) ),
						dimensions: dimensions.map( ( name ) => ( { name } ) ),
						dimensionFilters,
						orderby: orderBy?.metric
							? [ { metric: { metricName: orderBy.metric }, desc: orderBy.desc !== false } ]
							: orderBy?.dimension
							? [ { dimension: { dimensionName: orderBy.dimension }, desc: !! orderBy.desc } ]
							: undefined,
						limit: parseLimit( limit, 20 ),
					} );
					if ( Array.isArray( report.metricHeaders ) && ! report.metricHeaders.length ) {
						throw new Error(
							`Analytics didn't recognize these metrics: ${ metrics.join( ', ' ) }. Use GA4 Data API metric names, such as totalUsers or sessions.`
						);
					}

					return {
						rowCount: report.rowCount ?? report.rows?.length ?? 0,
						// The Site Kit Tester's totals don't add up to its rows, so demo sites leave them out.
						totals: isDemoSite( item ) ? undefined : analyticsTotals( report, metrics ),
						rows: analyticsRows( report, dimensions, metrics ),
					};
				} );
				return { ...describeReportPeriod( days ), ...result };
			},
		},
		{
			name: 'run_search_console_report',
			title: 'Run a Search Console report',
			description:
				'Runs a Search Console report through Site Kit for one site: clicks, impressions, click-through rate and average position, grouped by query, page, country, device or date. Pass url to report on one page.',
			inputSchema: {
				type: 'object',
				properties: {
					site: SITE_SCHEMA,
					dimensions: {
						type: 'array',
						items: { type: 'string', enum: [ 'query', 'page', 'country', 'device', 'date' ] },
						maxItems: 3,
						default: [],
					},
					days: DAYS_SCHEMA,
					url: { type: 'string', description: 'Optional. A page URL on the site, to report on that page only.' },
					limit: { type: 'integer', minimum: 1, maximum: MAX_ROWS, default: 20 },
				},
				required: [ 'site' ],
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { site, dimensions = [], days, url, limit } ) {
				days = parseDays( days );
				const [ result ] = await perSite( email, site, 'search-console', async ( item ) => ( {
					rows: searchRows(
						await siteReport( item, email, 'search-console', {
							...reportDates( days ),
							dimensions: dimensions.join( ',' ) || undefined,
							url,
							limit: parseLimit( limit, 20 ),
						} ),
						dimensions
					),
				} ) );
				return { ...describeReportPeriod( days ), ...result };
			},
		},
		{
			name: 'get_page_speed',
			title: 'Get page speed',
			description:
				'Runs Google PageSpeed Insights on a page through Site Kit: the performance score (0 to 100), lab metrics from Lighthouse, and Core Web Vitals from real visits when Google has enough of them. It checks the live page, so it takes 10 to 30 seconds; results are kept for 30 minutes. Leave out site to check every site\'s home page.',
			inputSchema: {
				type: 'object',
				properties: {
					site: OPTIONAL_SITE_SCHEMA,
					url: { type: 'string', description: 'Optional. A page URL on the site. Defaults to the home page.' },
					strategy: { type: 'string', enum: [ 'mobile', 'desktop' ], default: 'mobile' },
				},
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: true },
			async run( email, { site, url, strategy = 'mobile' } ) {
				strategy = strategy === 'desktop' ? 'desktop' : 'mobile';
				return {
					strategy,
					sites: await perSite( email, site, 'pagespeed', async ( item ) => {
						const page = url && site ? url : item.homeURL;
						const key = `${ item.id } ${ page } ${ strategy }`;
						const cached = pageSpeedCache.get( key );

						if ( cached && Date.now() - cached.time < PAGE_SPEED_CACHE_TIME ) {
							return cached.result;
						}

						const result = {
							page,
							...describePageSpeed( await siteReport( item, email, 'pagespeed', { url: page, strategy } ) ),
						};
						pageSpeedCache.set( key, { time: Date.now(), result } );
						return result;
					} ),
				};
			},
		},
		{
			name: 'run_adsense_report',
			title: 'Run an AdSense report',
			description:
				'Runs an AdSense report through Site Kit, for sites that have AdSense connected. Takes AdSense Management API metric and dimension names. Common metrics: ESTIMATED_EARNINGS, PAGE_VIEWS, PAGE_VIEWS_RPM, IMPRESSIONS, CLICKS, PAGE_VIEWS_CTR. Common dimensions: DATE, COUNTRY_NAME, PLATFORM_TYPE_NAME. Leave out site to get every site.',
			inputSchema: {
				type: 'object',
				properties: {
					site: OPTIONAL_SITE_SCHEMA,
					metrics: {
						type: 'array',
						items: { type: 'string' },
						minItems: 1,
						maxItems: 10,
						default: [ 'ESTIMATED_EARNINGS', 'PAGE_VIEWS_RPM', 'IMPRESSIONS', 'CLICKS' ],
					},
					dimensions: { type: 'array', items: { type: 'string' }, maxItems: 3, default: [] },
					days: DAYS_SCHEMA,
					limit: { type: 'integer', minimum: 1, maximum: MAX_ROWS, default: 20 },
				},
				additionalProperties: false,
			},
			annotations: { readOnlyHint: true, openWorldHint: false },
			async run( email, { site, metrics, dimensions = [], days, limit } ) {
				days = parseDays( days );
				metrics = metrics?.length ? metrics : [ 'ESTIMATED_EARNINGS', 'PAGE_VIEWS_RPM', 'IMPRESSIONS', 'CLICKS' ];
				return {
					...describeReportPeriod( days ),
					sites: await perSite( email, site, 'adsense', async ( item ) =>
						adsenseRows(
							await siteReport( item, email, 'adsense', {
								...reportDates( days ),
								metrics: metrics.join( ',' ),
								dimensions: dimensions.join( ',' ) || undefined,
								limit: parseLimit( limit, 20 ),
							} )
						)
					),
				};
			},
		},
	];

	/*
	 * MCP over Streamable HTTP. Every response is plain JSON; there is no event stream or session.
	 */

	const INSTRUCTIONS =
		'Site Kit Cloud gives read-only access to the Site Kit data of every WordPress site the signed-in Google account can see: Google Analytics, Search Console, PageSpeed Insights and AdSense, through Site Kit. Reports cover the last N days up to yesterday. Start with get_sites_overview for questions about all sites; use get_top_queries, get_top_pages and get_traffic_sources for common questions, and the run_*_report tools for anything else. Tools that take an optional site answer for every site when it is left out. Sites marked sampleData are demo sites: their Analytics and Search Console numbers are generated, not real traffic, while PageSpeed results are real.';

	function result( id, value ) {
		return { jsonrpc: '2.0', id, result: value };
	}

	function error( id, code, message ) {
		return { jsonrpc: '2.0', id, error: { code, message } };
	}

	async function handleMessage( message, email ) {
		if ( ! message || message.jsonrpc !== '2.0' || typeof message.method !== 'string' ) {
			return error( message?.id ?? null, -32600, 'Invalid request' );
		}

		// Notifications, such as notifications/initialized, need no answer.
		if ( message.id === undefined ) {
			return null;
		}

		const { id, method, params = {} } = message;

		switch ( method ) {
			case 'initialize':
				return result( id, {
					protocolVersion: PROTOCOL_VERSIONS.includes( params.protocolVersion )
						? params.protocolVersion
						: PROTOCOL_VERSIONS[ 0 ],
					capabilities: { tools: { listChanged: false } },
					serverInfo: { name: 'site-kit-cloud', title: 'Site Kit Cloud', version: '0.1.0' },
					instructions: INSTRUCTIONS,
				} );

			case 'ping':
				return result( id, {} );

			case 'tools/list':
				return result( id, {
					tools: TOOLS.map( ( { run, ...tool } ) => tool ),
				} );

			case 'tools/call': {
				const tool = TOOLS.find( ( item ) => item.name === params.name );

				if ( ! tool ) {
					return error( id, -32602, `Unknown tool: ${ params.name }` );
				}

				try {
					const output = await tool.run( email, params.arguments || {} );
					console.log( `MCP: ${ email } called ${ tool.name }` );
					return result( id, {
						content: [ { type: 'text', text: JSON.stringify( output, null, 2 ) } ],
						structuredContent: output,
					} );
				} catch ( toolError ) {
					return result( id, {
						content: [ { type: 'text', text: toolError.message } ],
						isError: true,
					} );
				}
			}

			default:
				return error( id, -32601, `Method not found: ${ method }` );
		}
	}

	function authenticate( req ) {
		const { resource } = urls( req );
		const [ scheme, value ] = ( req.headers.authorization || '' ).split( ' ' );
		const access = scheme?.toLowerCase() === 'bearer' ? unseal( 'access', value ) : null;
		return access && access.aud === resource ? access : null;
	}

	async function mcp( req, res ) {
		if ( req.method !== 'POST' ) {
			res.writeHead( 405, { Allow: 'POST' } );
			return res.end();
		}

		const access = authenticate( req );

		if ( ! access ) {
			const { resourceMetadata } = urls( req );
			const invalid = req.headers.authorization ? ', error="invalid_token"' : '';
			res.writeHead( 401, {
				'Content-Type': 'application/json',
				'WWW-Authenticate': `Bearer resource_metadata="${ resourceMetadata }", scope="${ SCOPE }"${ invalid }`,
			} );
			return res.end( JSON.stringify( { error: 'Sign in to Site Kit Cloud first.' } ) );
		}

		let body;
		try {
			body = JSON.parse( ( await readBody( req ) )?.toString( 'utf8' ) || '' );
		} catch {
			return sendJSON( res, 400, error( null, -32700, 'Parse error' ) );
		}

		const responses = (
			await Promise.all(
				( Array.isArray( body ) ? body : [ body ] ).map( ( message ) =>
					handleMessage( message, access.email )
				)
			)
		).filter( Boolean );

		if ( ! responses.length ) {
			res.writeHead( 202 );
			return res.end();
		}

		sendJSON( res, 200, Array.isArray( body ) ? responses : responses[ 0 ] );
	}

	/*
	 * Routes. Returns true when it handled the request.
	 */

	const CORS_PATHS = [ '/mcp', '/oauth/token', '/oauth/register' ];

	return async function handle( req, res, url ) {
		const { pathname } = url;
		const isWellKnown = pathname.startsWith( '/.well-known/' );

		// AI apps that run in a browser call these from their own origin.
		if ( isWellKnown || CORS_PATHS.includes( pathname ) ) {
			res.setHeader( 'Access-Control-Allow-Origin', '*' );
			res.setHeader( 'Access-Control-Allow-Headers', 'Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id' );
			res.setHeader( 'Access-Control-Allow-Methods', 'GET, POST, OPTIONS' );
			res.setHeader( 'Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id' );

			if ( req.method === 'OPTIONS' ) {
				res.writeHead( 204 );
				res.end();
				return true;
			}
		}

		if ( pathname.startsWith( '/.well-known/oauth-protected-resource' ) ) {
			protectedResourceMetadata( req, res );
			return true;
		}
		if (
			pathname.startsWith( '/.well-known/oauth-authorization-server' ) ||
			pathname.startsWith( '/.well-known/openid-configuration' )
		) {
			authorizationServerMetadata( req, res );
			return true;
		}
		if ( pathname === '/oauth/register' && req.method === 'POST' ) {
			await register( req, res );
			return true;
		}
		if ( pathname === '/oauth/authorize' ) {
			await authorize( req, res, url );
			return true;
		}
		if ( pathname === '/oauth/token' && req.method === 'POST' ) {
			await token( req, res );
			return true;
		}
		if ( pathname === '/mcp' ) {
			await mcp( req, res );
			return true;
		}

		return false;
	};
}
