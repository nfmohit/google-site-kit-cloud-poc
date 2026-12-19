// Demo data for the sites listed in DEMO_SITES, so each demo site shows its own numbers.
//
// - Analytics: the Site Kit Tester plugin answers reports with random numbers, seeded by the
//   report's `url` argument and filters only. Without a `url`, every site gets the same numbers.
//   For demo sites, the cloud adds the site's home URL to Analytics reports that have none, so the
//   tester seeds each site differently. On a real site that would narrow reports to the home page,
//   which is why it only applies to the listed sites.
// - Search Console: the tester has no random data for it, so the cloud answers Search Console
//   reports for demo sites itself, with numbers that stay the same for a site and day.

import { createHash } from 'node:crypto';

const ANALYTICS_REPORT_ROUTE = 'google-site-kit/v1/modules/analytics-4/data/report';
const SEARCH_ANALYTICS_ROUTE = 'google-site-kit/v1/modules/search-console/data/searchanalytics';

const QUERIES = [
	'how to add google analytics to wordpress',
	'site kit by google',
	'wordpress seo tips',
	'search console wordpress',
	'best wordpress plugins',
	'website traffic report',
	'core web vitals wordpress',
	'page speed test',
	'google tag manager wordpress',
	'track website visitors',
	'wordpress dashboard analytics',
	'keyword research for blogs',
	'adsense for wordpress',
	'how to improve page speed',
	'seo checklist',
	'wordpress site health',
	'google analytics 4 setup',
	'blog post ideas',
	'increase organic traffic',
	'wordpress hosting',
];

const PAGES = [
	'',
	'blog/',
	'about/',
	'blog/getting-started/',
	'contact/',
	'services/',
	'blog/seo-checklist/',
	'pricing/',
	'blog/page-speed-tips/',
	'blog/hello-world/',
];

const COUNTRIES = [ 'usa', 'gbr', 'ind', 'deu', 'can', 'aus', 'fra', 'bra', 'esp', 'nld' ];
const DEVICES = [ 'MOBILE', 'DESKTOP', 'TABLET' ];

const DAY = 24 * 60 * 60 * 1000;

// A number from 0 to 1 that is always the same for the same parts.
function random( ...parts ) {
	return createHash( 'sha256' ).update( parts.join( '|' ) ).digest().readUInt32BE( 0 ) / 2 ** 32;
}

function between( min, max, ...parts ) {
	return min + ( max - min ) * random( ...parts );
}

function normalize( value ) {
	return String( value )
		.trim()
		.toLowerCase()
		.replace( /^https?:\/\//, '' )
		.replace( /\/+$/, '' )
		.replace( /\//g, '~' );
}

function toDate( value ) {
	return new Date( `${ value }T00:00:00Z` );
}

function formatDate( date ) {
	return date.toISOString().slice( 0, 10 );
}

function datesBetween( startDate, endDate ) {
	const dates = [];
	for ( let time = toDate( startDate ).getTime(); time <= toDate( endDate ).getTime(); time += DAY ) {
		dates.push( formatDate( new Date( time ) ) );
	}
	return dates;
}

// Site Kit's date ranges, such as last-28-days, end yesterday.
function parseDateRange( params ) {
	if ( params.startDate && params.endDate ) {
		return { startDate: params.startDate, endDate: params.endDate };
	}

	const days = Number( /^last-(\d+)-days$/.exec( params.dateRange || '' )?.[ 1 ] || 28 );
	const end = new Date( Date.now() - DAY );
	return {
		startDate: formatDate( new Date( end.getTime() - ( days - 1 ) * DAY ) ),
		endDate: formatDate( end ),
	};
}

// The dimensions can come as "date", "date,query" or dimensions[0]=date.
function parseDimensions( search ) {
	return [ ...search.entries() ]
		.filter( ( [ key ] ) => /^dimensions(\[\d*\])?$/.test( key ) )
		.flatMap( ( [ , value ] ) => value.split( ',' ) )
		.map( ( value ) => value.trim() )
		.filter( Boolean );
}

export function createDemoData( demoSites = '' ) {
	// Commas, semicolons or spaces separate the sites.
	const listed = new Set( demoSites.split( /[\s,;]+/ ).map( normalize ).filter( Boolean ) );

	function isDemoSite( site ) {
		return (
			listed.size > 0 &&
			( listed.has( normalize( site.id ) ) || listed.has( normalize( new URL( site.homeURL ).host ) ) )
		);
	}

	// Search Console traffic for one site and day: a site-sized baseline, quieter weekends, a slow
	// trend over the year, and some day-to-day noise. It is sized to the tester's Analytics numbers,
	// which are small, so search clicks don't outnumber visitors by much.
	function day( site, date ) {
		const weekday = toDate( date ).getUTCDay();
		const years = ( toDate( date ).getTime() - toDate( '2026-01-01' ).getTime() ) / ( 365 * DAY );
		const impressions =
			between( 20, 150, site.id, 'impressions' ) *
			( weekday === 0 || weekday === 6 ? 0.72 : 1 ) *
			Math.max( 0.3, 1 + between( -0.25, 0.7, site.id, 'trend' ) * years ) *
			between( 0.8, 1.2, site.id, date, 'noise' );
		const ctr = between( 0.015, 0.045, site.id, 'ctr' ) * between( 0.85, 1.15, site.id, date, 'ctr' );

		return {
			impressions,
			clicks: impressions * ctr,
			position: between( 6, 28, site.id, 'position' ) * between( 0.92, 1.08, site.id, date, 'position' ),
		};
	}

	function pool( site, dimension, url ) {
		// A report for one page only has that page.
		if ( dimension === 'page' && url ) {
			return [ { key: url, weight: 1, rank: 0 } ];
		}

		const items = {
			query: QUERIES,
			page: PAGES.map( ( path ) => new URL( path, site.homeURL.replace( /\/?$/, '/' ) ).toString() ),
			country: COUNTRIES,
			device: DEVICES,
		}[ dimension ];

		if ( ! items ) {
			return null;
		}

		// Each site ranks the items in its own order, with a long tail. Devices keep their order:
		// mobile first, tablet last.
		return [ ...items ]
			.sort( ( a, b ) =>
				dimension === 'device' ? 0 : random( site.id, dimension, a ) - random( site.id, dimension, b )
			)
			.map( ( key, index, all ) => ( {
				key,
				rank: index / ( all.length - 1 ),
				weight: ( dimension === 'device' ? [ 0.62, 0.33, 0.05 ][ index ] : 1 / ( index + 1 ) ** 1.1 ) *
					between( 0.85, 1.15, site.id, dimension, key, 'weight' ),
			} ) );
	}

	function row( keys, totals, positionWeight ) {
		const impressions = Math.round( totals.impressions );
		const clicks = Math.min( impressions, Math.round( totals.clicks ) );
		return {
			keys,
			clicks,
			impressions,
			ctr: impressions ? clicks / impressions : 0,
			position: Math.round( ( totals.position / positionWeight ) * 10 ) / 10,
		};
	}

	// Answers a searchanalytics request like the Search Console API: rows of keys with clicks,
	// impressions, ctr and position.
	function searchAnalytics( site, search ) {
		const params = Object.fromEntries( search.entries() );
		const { startDate, endDate } = parseDateRange( params );
		const dimensions = parseDimensions( search );
		const limit = Number( params.limit || params.rowLimit ) || 1000;

		// A report for one page gets a share of the site's traffic.
		const pageShare = params.url ? between( 0.04, 0.3, site.id, params.url ) : 1;

		const others = dimensions.filter( ( dimension ) => dimension !== 'date' );
		const pools = others.map( ( dimension ) => pool( site, dimension, params.url ) );

		if ( pools.some( ( items ) => ! items ) ) {
			return [];
		}

		// Every combination of the other dimensions' items, with its share of the traffic, how well
		// it ranks (0 for the top item, 1 for the last) and how its click-through rate differs.
		let combinations = [ { keys: {}, weight: 1, rank: 0, ctr: 1 } ];
		others.forEach( ( dimension, index ) => {
			const items = pools[ index ];
			const total = items.reduce( ( sum, item ) => sum + item.weight, 0 );
			combinations = combinations.flatMap( ( combination ) =>
				items.map( ( item ) => ( {
					keys: { ...combination.keys, [ dimension ]: item.key },
					weight: combination.weight * ( item.weight / total ),
					rank: combination.rank + item.rank / others.length,
					ctr: combination.ctr * between( 0.7, 1.3, site.id, dimension, item.key, 'ctr' ),
				} ) )
			);
		} );

		const dates = datesBetween( startDate, endDate );
		const buckets = dimensions.includes( 'date' ) ? dates.map( ( date ) => [ date ] ) : [ dates ];
		const rows = [];

		for ( const bucket of buckets ) {
			const totals = bucket.reduce(
				( sum, date ) => {
					const traffic = day( site, date );
					return {
						impressions: sum.impressions + traffic.impressions * pageShare,
						clicks: sum.clicks + traffic.clicks * pageShare,
						position: sum.position + traffic.position,
					};
				},
				{ impressions: 0, clicks: 0, position: 0 }
			);

			for ( const combination of combinations ) {
				const keys = dimensions.map( ( dimension ) =>
					dimension === 'date' ? bucket[ 0 ] : combination.keys[ dimension ]
				);
				// Top queries and pages rank better than the site's average, the long tail worse.
				const position = others.length ? 0.55 + 0.9 * combination.rank : 1;
				rows.push(
					row(
						keys,
						{
							impressions: totals.impressions * combination.weight,
							clicks: totals.clicks * combination.weight * combination.ctr,
							position: totals.position * position,
						},
						bucket.length
					)
				);
			}
		}

		const sorted = dimensions.length === 1 && dimensions[ 0 ] === 'date'
			? rows
			: rows.sort( ( a, b ) => b.clicks - a.clicks || b.impressions - a.impressions );

		return sorted.filter( ( item ) => item.impressions > 0 || ! others.length ).slice( 0, limit );
	}

	// Adds the site's URL to an Analytics report request that has none, for the tester's seed.
	function analyticsSearch( site, search ) {
		const params = new URLSearchParams( search );
		if ( ! params.has( 'url' ) ) {
			params.set( 'url', site.homeURL );
		}
		return `?${ params }`;
	}

	return {
		enabled: listed.size > 0,
		isDemoSite,
		searchAnalytics,
		analyticsSearch,
		ANALYTICS_REPORT_ROUTE,
		SEARCH_ANALYTICS_ROUTE,
	};
}
