// Site Kit Cloud hackathon PoC: shows the Site Kit dashboard of every site you can see, in one place.
//
// People sign in with Google. Sites with the Site Kit Cloud Assistant plugin register themselves
// here and share a secret. For each request to a site, this server signs a short-lived assertion
// of the signed-in person's Google email with that secret. The site acts as the WordPress user who
// connected that Google account to Site Kit, so the Google tokens never leave the site.
//
// Environment:
// - PORT: port to listen on. Defaults to 4100.
// - GOOGLE_CLIENT_ID: OAuth client ID for Sign in with Google.
// - SESSION_SECRET: secret that signs session cookies. Defaults to a random one per start.
// - REGISTRY_FILE: where registered sites are saved. Defaults to app/data/registry.json.
// - DEV_LOGIN: set to 1 to allow signing in with any email, without Google. Local testing only.
// - PUBLIC_URL: the app's public origin, such as https://site-kit-cloud-poc.web.app. OAuth and MCP
//   use it in their URLs. Defaults to the request's forwarded host.
// - DEMO_SITES: the sites that show demo data, such as the Site Kit Tester sites used in demos, as
//   IDs or hosts separated by commas, semicolons or spaces. Other sites show their real data. See
//   demo-data.mjs.

import { createServer } from 'node:http';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createDemoData } from './demo-data.mjs';
import { createMCP } from './mcp.mjs';
import {
	DATE_RANGES,
	renderAddSite,
	renderConnectAI,
	renderConsent,
	renderDashboardPage,
	renderLogin,
	renderSiteList,
} from './pages.mjs';

const PORT = process.env.PORT || 4100;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const DEV_LOGIN = process.env.DEV_LOGIN === '1';
const SESSION_SECRET =
	process.env.SESSION_SECRET || randomBytes( 32 ).toString( 'hex' );
const PUBLIC_URL = ( process.env.PUBLIC_URL || '' ).replace( /\/+$/, '' );
const REGISTRY_FILE =
	process.env.REGISTRY_FILE ||
	fileURLToPath( new URL( './data/registry.json', import.meta.url ) );

const demoData = createDemoData( process.env.DEMO_SITES || '' );

const STATIC_DIR = fileURLToPath( new URL( './static/', import.meta.url ) );

// Firebase Hosting passes only a cookie named __session on to Cloud Run.
const SESSION_COOKIE = '__session';
const SESSION_LIFETIME = 12 * 60 * 60;
const ASSERTION_LIFETIME = 5 * 60;
const DISCOVERY_CACHE_TIME = 60 * 1000;

/*
 * Helpers.
 */

function now() {
	return Math.floor( Date.now() / 1000 );
}

function sign( secret, purpose, message ) {
	return createHmac( 'sha256', secret )
		.update( `${ purpose }:${ message }` )
		.digest( 'hex' );
}

function safeEqual( a, b ) {
	const bufferA = Buffer.from( String( a ) );
	const bufferB = Buffer.from( String( b ) );
	return bufferA.length === bufferB.length && timingSafeEqual( bufferA, bufferB );
}

async function readBody( req ) {
	const chunks = [];
	for await ( const chunk of req ) {
		chunks.push( chunk );
	}
	return chunks.length ? Buffer.concat( chunks ) : undefined;
}

async function readJSON( req ) {
	const body = await readBody( req );
	return body ? JSON.parse( body.toString( 'utf8' ) ) : {};
}

function send( res, status, body, type = 'text/html; charset=utf-8' ) {
	res.writeHead( status, { 'Content-Type': type } );
	res.end( body );
}

function sendJSON( res, status, data ) {
	send( res, status, JSON.stringify( data ), 'application/json' );
}

function redirect( res, location, headers = {} ) {
	res.writeHead( 302, { Location: location, ...headers } );
	res.end();
}

// A path on this app to return to after sign-in, or / when it isn't one.
function localPath( value ) {
	return /^\/(?![\/\\])/.test( value || '' ) ? value : '/';
}

function publicURL( req ) {
	if ( PUBLIC_URL ) {
		return PUBLIC_URL;
	}
	const proto = req.headers[ 'x-forwarded-proto' ]?.split( ',' )[ 0 ] || 'http';
	const host = req.headers[ 'x-forwarded-host' ]?.split( ',' )[ 0 ] || req.headers.host;
	return `${ proto }://${ host }`;
}

function isHTTPURL( value ) {
	try {
		return [ 'http:', 'https:' ].includes( new URL( value ).protocol );
	} catch {
		return false;
	}
}

/*
 * Registered sites.
 */

const registry = new Map();

try {
	for ( const site of JSON.parse( await readFile( REGISTRY_FILE, 'utf8' ) ) ) {
		registry.set( site.id, site );
	}
} catch {
	// No saved sites yet.
}

async function saveRegistry() {
	await mkdir( dirname( REGISTRY_FILE ), { recursive: true } );
	await writeFile( REGISTRY_FILE, JSON.stringify( [ ...registry.values() ], null, '\t' ) );
}

function siteID( homeURL ) {
	const url = new URL( homeURL );
	return ( url.host + url.pathname ).replace( /\/+$/, '' ).replace( /\//g, '~' );
}

// Builds a URL for a REST route on a site, for both pretty and plain permalinks.
function restURL( site, route, search = '' ) {
	const root = new URL( site.restURL );
	route = route.replace( /^\/+/, '' );

	if ( root.searchParams.has( 'rest_route' ) ) {
		root.searchParams.set( 'rest_route', `/${ route }` );
		for ( const [ key, value ] of new URLSearchParams( search ) ) {
			root.searchParams.append( key, value );
		}
		return root.toString();
	}

	return new URL( route + search, root.href.replace( /\/?$/, '/' ) ).toString();
}

// The assertion a site checks to know who is asking. It is valid only for this site, for 5 minutes.
function createAssertion( site, email ) {
	const payload = Buffer.from(
		JSON.stringify( {
			email,
			aud: site.homeURL,
			exp: now() + ASSERTION_LIFETIME,
		} )
	).toString( 'base64url' );

	return `${ payload }.${ sign( site.secret, 'auth', payload ) }`;
}

function fetchFromSite( site, email, route, options = {} ) {
	const { search = '', headers = {}, timeout = 30000, ...rest } = options;

	return fetch( restURL( site, route, search ), {
		...rest,
		headers: {
			...headers,
			'X-SK-Cloud-Assertion': createAssertion( site, email ),
		},
		signal: AbortSignal.timeout( timeout ),
	} );
}

async function registerSite( req, res ) {
	const { name, homeURL, restURL: siteRestURL, secret } = await readJSON( req );

	if (
		! isHTTPURL( homeURL ) ||
		! isHTTPURL( siteRestURL ) ||
		new URL( homeURL ).host !== new URL( siteRestURL ).host ||
		! /^[a-f0-9]{64}$/.test( secret || '' )
	) {
		return sendJSON( res, 400, { error: 'Invalid registration.' } );
	}

	const site = {
		id: siteID( homeURL ),
		name: String( name || new URL( homeURL ).host ),
		homeURL,
		restURL: siteRestURL,
		secret,
	};

	// Checks that the site at homeURL holds the secret, so nobody can register a site they don't control.
	const challenge = randomBytes( 32 ).toString( 'hex' );
	const response = await fetch(
		restURL( site, 'sk-cloud/v1/verify', `?challenge=${ challenge }` ),
		{ signal: AbortSignal.timeout( 10000 ) }
	);
	const { signature } = response.ok ? await response.json() : {};

	if ( ! safeEqual( signature, sign( secret, 'verify', challenge ) ) ) {
		return sendJSON( res, 403, { error: 'The site could not prove it holds the secret.' } );
	}

	registry.set( site.id, { ...site, registeredAt: new Date().toISOString() } );
	await saveRegistry();
	discoveryCache.clear();

	console.log( `Registered ${ site.homeURL }` );
	sendJSON( res, 200, { id: site.id } );
}

/*
 * Sessions.
 */

function getSession( req ) {
	const cookie = ( req.headers.cookie || '' )
		.split( /;\s*/ )
		.find( ( part ) => part.startsWith( `${ SESSION_COOKIE }=` ) );

	if ( ! cookie ) {
		return null;
	}

	const [ payload, signature ] = cookie.slice( SESSION_COOKIE.length + 1 ).split( '.' );

	if ( ! payload || ! safeEqual( signature, sign( SESSION_SECRET, 'session', payload ) ) ) {
		return null;
	}

	const session = JSON.parse( Buffer.from( payload, 'base64url' ).toString( 'utf8' ) );
	return session.exp > now() ? session : null;
}

function sessionCookie( req, value, maxAge ) {
	const secure = req.headers[ 'x-forwarded-proto' ] === 'https' ? '; Secure' : '';
	return `${ SESSION_COOKIE }=${ value }; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ maxAge }${ secure }`;
}

function startSession( req, res, { email, name, picture } ) {
	const payload = Buffer.from(
		JSON.stringify( { email, name, picture, exp: now() + SESSION_LIFETIME } )
	).toString( 'base64url' );
	const value = `${ payload }.${ sign( SESSION_SECRET, 'session', payload ) }`;

	res.setHeader( 'Set-Cookie', sessionCookie( req, value, SESSION_LIFETIME ) );
}

async function signInWithGoogle( req, res ) {
	const { credential } = await readJSON( req );
	const response = await fetch(
		`https://oauth2.googleapis.com/tokeninfo?id_token=${ encodeURIComponent( credential || '' ) }`
	);
	const token = await response.json();

	if (
		! response.ok ||
		! GOOGLE_CLIENT_ID ||
		token.aud !== GOOGLE_CLIENT_ID ||
		! [ 'accounts.google.com', 'https://accounts.google.com' ].includes( token.iss ) ||
		token.email_verified !== 'true' ||
		Number( token.exp ) < now()
	) {
		return sendJSON( res, 401, { error: 'Google sign-in failed.' } );
	}

	startSession( req, res, {
		email: token.email,
		name: token.name || token.email,
		picture: token.picture || '',
	} );
	sendJSON( res, 200, { ok: true } );
}

async function signInForDevelopment( req, res ) {
	const form = new URLSearchParams( ( await readBody( req ) )?.toString() );
	const email = form.get( 'email' );

	if ( ! email ) {
		return redirect( res, '/login' );
	}

	startSession( req, res, { email, name: email, picture: '' } );
	redirect( res, localPath( form.get( 'next' ) ) );
}

/*
 * Discovery: the sites where the signed-in person's Google account is connected to Site Kit.
 */

const discoveryCache = new Map();

// The site's Site Kit modules and whether each is connected, or null when they can't be loaded.
async function fetchModules( site, email ) {
	try {
		const response = await fetchFromSite(
			site,
			email,
			'google-site-kit/v1/core/modules/data/list',
			{ timeout: 8000 }
		);
		if ( ! response.ok ) {
			return null;
		}
		return ( await response.json() )
			.filter( ( module ) => ! module.internal )
			.map( ( { slug, connected } ) => ( { slug, connected } ) );
	} catch {
		return null;
	}
}

async function discoverSites( email, refresh = false ) {
	const cached = discoveryCache.get( email );

	if ( cached && ! refresh && Date.now() - cached.time < DISCOVERY_CACHE_TIME ) {
		return cached.sites;
	}

	const results = await Promise.all(
		[ ...registry.values() ].map( async ( site ) => {
			try {
				const response = await fetchFromSite( site, email, 'sk-cloud/v1/me', {
					timeout: 8000,
				} );
				if ( ! response.ok ) {
					return null;
				}
				return { ...site, modules: await fetchModules( site, email ) };
			} catch {
				return null;
			}
		} )
	);

	const sites = results.filter( Boolean );
	discoveryCache.set( email, { time: Date.now(), sites } );
	return sites;
}

/*
 * Stats: a site's headline numbers for the chosen date range, compared with the same number of days
 * before it.
 */

const STATS_CACHE_TIME = 5 * 60 * 1000;
const statsCache = new Map();

function daysAgo( days ) {
	const date = new Date();
	date.setUTCDate( date.getUTCDate() - days );
	return date.toISOString().slice( 0, 10 );
}

// The last N days up to yesterday, as Site Kit counts them, and the N days before.
function statsRanges( days ) {
	return {
		startDate: daysAgo( days ),
		endDate: daysAgo( 1 ),
		compareStartDate: daysAgo( days * 2 ),
		compareEndDate: daysAgo( days + 1 ),
	};
}

// One of Site Kit's date ranges from ?days=, or 28 like Site Kit.
function parseDays( url ) {
	const days = Number( url.searchParams.get( 'days' ) );
	return DATE_RANGES.includes( days ) ? days : 28;
}

async function fetchReport( site, email, route, params ) {
	const response = await fetchFromSite( site, email, route, {
		search: `?${ new URLSearchParams( params ) }`,
		timeout: 15000,
	} );

	if ( ! response.ok ) {
		throw new Error( `${ route } failed: ${ response.status }` );
	}

	return response.json();
}

async function fetchAnalytics( site, email, ranges ) {
	const report = await fetchReport(
		site,
		email,
		'google-site-kit/v1/modules/analytics-4/data/report',
		{
			...ranges,
			'metrics[0][name]': 'totalUsers',
			'metrics[1][name]': 'screenPageViews',
			// Gives the Site Kit Tester a seed of its own for each demo site. See demo-data.mjs.
			...( demoData.isDemoSite( site ) && { url: site.homeURL } ),
		}
	);
	const total = ( range, metric ) =>
		Number(
			report.totals?.find( ( row ) => row.dimensionValues?.[ 0 ]?.value === range )
				?.metricValues?.[ metric ]?.value ?? 0
		);
	const stat = ( metric ) => ( {
		current: total( 'date_range_0', metric ),
		previous: total( 'date_range_1', metric ),
	} );

	return { visitors: stat( 0 ), pageviews: stat( 1 ) };
}

// Search Console has no comparison ranges, so this loads both periods by day and splits them.
async function fetchSearch( site, email, ranges ) {
	const params = { startDate: ranges.compareStartDate, endDate: ranges.endDate, dimensions: 'date' };
	const rows = demoData.isDemoSite( site )
		? demoData.searchAnalytics( site, new URLSearchParams( params ) )
		: await fetchReport(
				site,
				email,
				'google-site-kit/v1/modules/search-console/data/searchanalytics',
				params
		  );
	const clicks = { current: 0, previous: 0 };
	const impressions = { current: 0, previous: 0 };

	for ( const row of rows ) {
		const period = row.keys[ 0 ] >= ranges.startDate ? 'current' : 'previous';
		clicks[ period ] += row.clicks;
		impressions[ period ] += row.impressions;
	}

	return { clicks, impressions };
}

/*
 * Reports for MCP tools: any report that Site Kit offers for a site's services, with demo data for
 * demo sites.
 */

// Turns nested options into the bracketed query that WordPress parses, such as metrics[0][name]=x.
function toQuery( options, prefix = '', params = new URLSearchParams() ) {
	for ( const [ key, value ] of Object.entries( options ) ) {
		const name = prefix ? `${ prefix }[${ key }]` : key;
		if ( value === undefined || value === null ) {
			continue;
		}
		if ( typeof value === 'object' ) {
			toQuery( value, name, params );
		} else {
			params.append( name, String( value ) );
		}
	}
	return params;
}

const REPORT_ROUTES = {
	analytics: 'google-site-kit/v1/modules/analytics-4/data/report',
	'search-console': 'google-site-kit/v1/modules/search-console/data/searchanalytics',
	adsense: 'google-site-kit/v1/modules/adsense/data/report',
	pagespeed: 'google-site-kit/v1/modules/pagespeed-insights/data/pagespeed',
};

// Runs a report on a site and returns Site Kit's response, or throws with Site Kit's error message.
async function siteReport( site, email, service, options ) {
	const params = toQuery( options );

	if ( demoData.isDemoSite( site ) ) {
		if ( service === 'search-console' ) {
			return demoData.searchAnalytics( site, params );
		}
		if ( service === 'analytics' && ! params.has( 'url' ) ) {
			params.set( 'url', site.homeURL );
		}
	}

	const response = await fetchFromSite( site, email, REPORT_ROUTES[ service ], {
		search: `?${ params }`,
		timeout: service === 'pagespeed' ? 90000 : 20000,
	} );
	const body = await response.json().catch( () => null );

	if ( ! response.ok ) {
		throw new Error( body?.message || `The site answered ${ response.status }.` );
	}

	return body;
}

// Each number is null when its service isn't connected or its report fails.
async function fetchStats( site, email, days, refresh = false ) {
	const key = `${ email } ${ site.id } ${ days }`;
	const cached = statsCache.get( key );

	if ( cached && ! refresh && Date.now() - cached.time < STATS_CACHE_TIME ) {
		return cached.stats;
	}

	const ranges = statsRanges( days );
	const [ analytics, search ] = await Promise.allSettled( [
		fetchAnalytics( site, email, ranges ),
		fetchSearch( site, email, ranges ),
	] );
	const stats = {
		visitors: analytics.value?.visitors ?? null,
		pageviews: analytics.value?.pageviews ?? null,
		clicks: search.value?.clicks ?? null,
		impressions: search.value?.impressions ?? null,
	};

	statsCache.set( key, { time: Date.now(), stats } );
	return stats;
}

/*
 * Pages.
 */

async function renderDashboard( session, site ) {
	const response = await fetchFromSite( site, session.email, 'sk-cloud/v1/bootstrap' );

	if ( ! response.ok ) {
		throw new Error(
			`Bootstrap request failed: ${ response.status } ${ await response.text() }`
		);
	}

	return renderDashboardPage( {
		session,
		site,
		bootstrap: await response.json(),
		rootURL: `/proxy/${ encodeURIComponent( site.id ) }/`,
	} );
}

// Serves the Site Kit CSS and graphics in static/.
const STATIC_TYPES = {
	'.css': 'text/css; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.zip': 'application/zip',
};

// Site Kit's CSS is over 1 MB, and neither Cloud Run nor Firebase Hosting compresses it, so this
// gzips each file once and keeps it in memory.
const gzipCache = new Map();

async function serveStatic( req, res, pathname ) {
	const file = normalize( join( STATIC_DIR, decodeURIComponent( pathname.slice( '/static/'.length ) ) ) );

	if ( ! file.startsWith( STATIC_DIR ) || ! STATIC_TYPES[ extname( file ) ] ) {
		return send( res, 404, 'Not found', 'text/plain' );
	}

	try {
		const headers = {
			'Content-Type': STATIC_TYPES[ extname( file ) ],
			'Cache-Control': 'public, max-age=3600',
			Vary: 'Accept-Encoding',
		};

		if ( extname( file ) !== '.zip' && /\bgzip\b/.test( req.headers[ 'accept-encoding' ] || '' ) ) {
			if ( ! gzipCache.has( file ) ) {
				gzipCache.set( file, gzipSync( await readFile( file ) ) );
			}
			res.writeHead( 200, { ...headers, 'Content-Encoding': 'gzip' } );
			return res.end( gzipCache.get( file ) );
		}

		res.writeHead( 200, headers );
		res.end( await readFile( file ) );
	} catch {
		send( res, 404, 'Not found', 'text/plain' );
	}
}

/*
 * Proxy: forwards the dashboard's REST requests to the site, signed for the signed-in person.
 */

async function proxy( req, res, session, site, route, search ) {
	if ( demoData.isDemoSite( site ) && req.method === 'GET' ) {
		if ( route === demoData.SEARCH_ANALYTICS_ROUTE ) {
			return sendJSON( res, 200, demoData.searchAnalytics( site, new URLSearchParams( search ) ) );
		}
		if ( route === demoData.ANALYTICS_REPORT_ROUTE ) {
			search = demoData.analyticsSearch( site, search );
		}
	}

	const headers = {};

	for ( const name of [ 'content-type', 'accept', 'x-http-method-override' ] ) {
		if ( req.headers[ name ] ) {
			headers[ name ] = req.headers[ name ];
		}
	}

	const hasBody = ! [ 'GET', 'HEAD' ].includes( req.method );
	const response = await fetchFromSite( site, session.email, route, {
		method: req.method,
		search,
		headers,
		body: hasBody ? await readBody( req ) : undefined,
	} );

	res.writeHead( response.status, {
		'Content-Type': response.headers.get( 'content-type' ) || 'application/json',
	} );
	res.end( Buffer.from( await response.arrayBuffer() ) );
}

/*
 * MCP, for AI apps. See mcp.mjs.
 */

const handleMCP = createMCP( {
	secret: SESSION_SECRET,
	publicURL,
	getSession,
	discoverSites,
	fetchStats,
	statsRanges,
	isDemoSite: demoData.isDemoSite,
	siteReport,
	renderConsent,
	readBody,
	send,
	sendJSON,
	redirect,
} );

/*
 * Routes.
 */

createServer( async ( req, res ) => {
	const url = new URL( req.url, `http://${ req.headers.host }` );

	// Every page and proxied response depends on who is signed in, so the Firebase Hosting CDN must not cache them.
	res.setHeader( 'Cache-Control', 'private, no-store' );
	const [ , section, id, ...rest ] = url.pathname.split( '/' );

	try {
		if ( req.method === 'POST' && url.pathname === '/api/register' ) {
			return await registerSite( req, res );
		}

		if ( await handleMCP( req, res, url ) ) {
			return;
		}

		if ( url.pathname.startsWith( '/static/' ) ) {
			return await serveStatic( req, res, url.pathname );
		}

		if ( url.pathname === '/login' ) {
			return send(
				res,
				200,
				renderLogin( {
					clientID: GOOGLE_CLIENT_ID,
					devLogin: DEV_LOGIN,
					next: localPath( url.searchParams.get( 'next' ) ),
				} )
			);
		}

		if ( req.method === 'POST' && url.pathname === '/auth/google' ) {
			return await signInWithGoogle( req, res );
		}

		if ( req.method === 'POST' && url.pathname === '/auth/dev' && DEV_LOGIN ) {
			return await signInForDevelopment( req, res );
		}

		if ( url.pathname === '/logout' ) {
			return redirect( res, '/login', { 'Set-Cookie': sessionCookie( req, '', 0 ) } );
		}

		const session = getSession( req );

		if ( ! session ) {
			return section === 'proxy' || section === 'api'
				? sendJSON( res, 401, { error: 'Not signed in.' } )
				: redirect( res, '/login' );
		}

		if ( url.pathname === '/' ) {
			const sites = await discoverSites( session.email, url.searchParams.has( 'refresh' ) );
			return send(
				res,
				200,
				renderSiteList( { session, sites, days: parseDays( url ) } )
			);
		}

		if ( url.pathname === '/connect-ai' ) {
			return send( res, 200, renderConnectAI( { session, mcpURL: `${ publicURL( req ) }/mcp` } ) );
		}

		if ( url.pathname === '/add-site' ) {
			return send( res, 200, renderAddSite( { session } ) );
		}

		if ( section === 'api' && id === 'stats' && registry.has( decodeURIComponent( rest[ 0 ] || '' ) ) ) {
			return sendJSON(
				res,
				200,
				await fetchStats(
					registry.get( decodeURIComponent( rest[ 0 ] ) ),
					session.email,
					parseDays( url ),
					url.searchParams.has( 'refresh' )
				)
			);
		}

		const site = registry.get( decodeURIComponent( id || '' ) );

		if ( section === 'sites' && site ) {
			return send( res, 200, await renderDashboard( session, site ) );
		}

		if ( section === 'proxy' && site ) {
			return await proxy( req, res, session, site, rest.join( '/' ), url.search );
		}

		send( res, 404, 'Not found', 'text/plain' );
	} catch ( error ) {
		console.error( error );
		send( res, 502, String( error.message ), 'text/plain' );
	}
} ).listen( PORT, () => {
	if ( demoData.enabled ) {
		console.log( `Demo data for: ${ process.env.DEMO_SITES }` );
	}
	console.log( `Site Kit Cloud PoC running at http://localhost:${ PORT }` );
} );
