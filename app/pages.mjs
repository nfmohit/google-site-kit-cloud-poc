// Page templates. They reuse Site Kit's markup, CSS classes, logo and splash graphics, so the cloud
// looks like Site Kit. The CSS and graphics come from a Site Kit build: see sync-site-kit-assets.sh.

import { readFileSync } from 'node:fs';

const STATIC_DIR = new URL( './static/site-kit/', import.meta.url );

function readSVG( name, className ) {
	return readFileSync( new URL( `${ name }.svg`, STATIC_DIR ), 'utf8' )
		.replace( /<\?xml[^>]*>\s*/, '' )
		.replace( /<title>[^<]*<\/title>/, '' )
		.replace(
		'<svg ',
		`<svg class="${ className }" aria-hidden="true" focusable="false" `
	);
}

const LOGO_G = readSVG( 'logo-g', 'googlesitekit-logo__logo-g' );
const LOGO_SITE_KIT = readSVG( 'logo-sitekit', 'googlesitekit-logo__logo-sitekit' );
const HELP_ICON = readSVG( 'icons/help', '' );
const PLUS_ICON = readSVG( 'icons/plus', 'mdc-button__icon' );
// Material Icons' auto_awesome, from the same classic set as Site Kit's help icon.
const AI_ICON =
	'<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z"/></svg>';
const DATE_RANGE_ICON = readSVG( 'icons/date-range', '' ).replace( '<svg ', '<svg width="20" height="20" ' );

export const DATE_RANGES = [ 7, 14, 28, 90 ];
// Material Symbols "refresh" (Apache-2.0). Site Kit has no refresh icon.
const REFRESH_ICON =
	'<svg width="20" height="20" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false"><path d="M480-160q-134 0-227-93t-93-227q0-134 93-227t227-93q69 0 132 28.5T720-690v-110h80v280H520v-80h168q-32-56-87.5-88T480-720q-100 0-170 70t-70 170q0 100 70 170t170 70q77 0 139-44t87-116h84q-28 106-114 173t-196 67Z"/></svg>';
const DOCUMENTATION_ICON = readSVG( 'icons/documentation', '' );
const SUPPORT_ICON = readSVG( 'icons/support', '' );
const FEEDBACK_ICON = readSVG( 'icons/feedback', '' );
// Material Symbols "logout" (Apache-2.0). Site Kit has no sign-out icon.
const SIGN_OUT_ICON =
	'<svg width="24" height="24" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h280v80H200v560h280v80H200Zm440-160-55-58 102-102H360v-80h327L585-622l55-58 200 200-200 200Z"/></svg>';
const SPLASH_BACKGROUND = readSVG(
	'splash-graphic',
	'googlesitekit-setup__splash-graphic-background'
);

const FONTS_URL =
	'https://fonts.googleapis.com/css?family=Google+Sans+Text:400,500|Google+Sans+Display:400,500,700&subset=latin-ext&display=fallback';

export function escapeHTML( text ) {
	return String( text ).replace(
		/[&<>"]/g,
		( char ) =>
			( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } )[ char ]
	);
}

// Styles for the cloud's own additions, which both the cloud pages and the dashboard page use.
const CLOUD_STYLES = `
body { margin: 0; background: #f3f5f7; }
/* wp-admin's rule for visually hidden text, which Site Kit's markup relies on. */
.screen-reader-text { border: 0; clip-path: inset(50%); height: 1px; margin: -1px; overflow: hidden; padding: 0; position: absolute; width: 1px; word-wrap: normal !important; }
.googlesitekit-plugin .googlesitekit-header__logo { align-items: center; }
/* The link is otherwise taller than the logo, which puts the logo above the badge and site name. */
.googlesitekit-plugin .googlesitekit-header__logo-link, .googlesitekit-plugin .googlesitekit-header__logo-link .googlesitekit-cta-link__contents { align-items: center; display: inline-flex; line-height: 0; }
.googlesitekit-plugin .skc-logo { align-items: center; display: inline-flex; gap: 5px; }
.googlesitekit-plugin .skc-logo__cloud { color: #161b18; font-family: "Google Sans Display", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 21px; font-weight: 400; letter-spacing: -0.2px; line-height: 29px; }
/* The site name sits on the same baseline as the logo's wordmark. */
.googlesitekit-plugin .skc-site-name { align-items: center; color: #6c726e; display: inline-flex; font-family: "Google Sans Text", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 16px; line-height: 29px; margin-left: 14px; padding-top: 2px; white-space: nowrap; }
.googlesitekit-plugin .skc-site-name::before { background: #c4c7c5; content: ""; height: 20px; margin-right: 14px; transform: rotate(20deg); width: 1px; }
@media (min-width: 840px) {
	.googlesitekit-plugin .googlesitekit-header .googlesitekit-header__logo.mdc-layout-grid__cell { display: flex; grid-column-end: span 5; }
	.googlesitekit-plugin .googlesitekit-header .googlesitekit-header__children.mdc-layout-grid__cell { grid-column-end: span 7; }
}
.googlesitekit-plugin .skc-user-menu .googlesitekit-user-menu__item { color: inherit; text-decoration: none; }
.googlesitekit-plugin .skc-menu-link { color: inherit; display: block; text-decoration: none; }
.googlesitekit-plugin .skc-menu-link:hover, .googlesitekit-plugin .skc-menu-link:focus { color: inherit; text-decoration: none; }
@media (max-width: 599px) {
	.googlesitekit-plugin .skc-site-name { display: none; }
}
/* Site Kit shows only the G below 450px, so the Cloud wordmark goes too. */
@media (max-width: 449px) {
	.googlesitekit-plugin .skc-logo__cloud { display: none; }
}
`;

// Styles only the cloud pages need, on top of Site Kit's.
const PAGE_STYLES = `
.googlesitekit-plugin .googlesitekit-splash .googlesitekit-setup__splash-graphic-screenshot img { display: block; height: auto; margin: 0 4%; max-width: 92%; position: relative; top: 40px; z-index: 11; }
.googlesitekit-plugin .skc-signin { margin-top: 32px; min-height: 44px; }
.googlesitekit-plugin .skc-error { color: #ac4220; }
.googlesitekit-plugin .googlesitekit-setup p.skc-consent-host { color: #6c726e; margin-top: 16px; }
.googlesitekit-plugin .skc-consent { display: flex; gap: 8px; margin-top: 32px; }
.googlesitekit-plugin .skc-dev-signin { border-top: 1px solid #ebeef0; display: flex; flex-wrap: wrap; gap: 8px; margin-top: 32px; padding-top: 24px; }
.googlesitekit-plugin .skc-dev-signin p { margin: 0 0 4px; width: 100%; }
.googlesitekit-plugin .skc-dev-signin input { border: 1px solid #c4c7c5; border-radius: 8px; font: inherit; padding: 8px 12px; width: 260px; }
.googlesitekit-plugin .skc-main { padding-top: 32px; }
.googlesitekit-plugin .skc-main__intro { align-items: center; display: flex; flex-wrap: wrap; gap: 8px 16px; justify-content: space-between; margin-bottom: 24px; }
.googlesitekit-plugin .skc-main__intro h1 { white-space: nowrap; }
.googlesitekit-plugin .skc-site-list { background: #fff; border-radius: 16px; overflow: hidden; }
.googlesitekit-plugin .skc-site-list__head, .googlesitekit-plugin .skc-site-row { align-items: center; display: grid; gap: 20px; grid-template-columns: minmax(200px, 1fr) repeat(4, 96px) 248px 140px; padding: 0 24px; }
.googlesitekit-plugin .skc-site-list__head { color: #6c726e; font-size: 12px; font-weight: 500; white-space: nowrap; letter-spacing: 0.2px; padding-bottom: 12px; padding-top: 16px; text-transform: uppercase; }
.googlesitekit-plugin .skc-site-row { border-top: 1px solid #ebeef0; color: inherit; min-height: 72px; text-decoration: none; transition: background-color 0.15s ease-in-out; }
/* Site Kit underlines links on hover and outlines them 3px outside on focus, which doesn't suit a
   whole row. The hover color is a green tint so it stands apart from both the card and the page. */
.googlesitekit-plugin .skc-site-row:hover, .googlesitekit-plugin .skc-site-row:focus { background: #f2f7f4; color: inherit; outline: none; text-decoration: none; }
.googlesitekit-plugin .skc-site-row:focus-visible { outline: 2px solid #3c7251; outline-offset: -2px; }
.googlesitekit-plugin .skc-site-row__site { align-items: center; display: flex; gap: 16px; min-width: 0; }
.googlesitekit-plugin .skc-site-row__avatar { align-items: center; border-radius: 50%; color: #fff; display: flex; flex: none; font-family: "Google Sans Display", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 18px; font-weight: 500; height: 40px; justify-content: center; width: 40px; }
.googlesitekit-plugin .skc-site-row__text { min-width: 0; }
.googlesitekit-plugin .skc-site-row__name { color: #161b18; font-family: "Google Sans Text", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 16px; font-weight: 500; }
.googlesitekit-plugin .skc-site-row__url { color: #6c726e; font-size: 14px; }
.googlesitekit-plugin .skc-site-row__name, .googlesitekit-plugin .skc-site-row__url { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.googlesitekit-plugin .skc-services { align-items: center; display: flex; gap: 8px; }
.googlesitekit-plugin .skc-service { display: inline-flex; height: 24px; position: relative; width: 24px; }
.googlesitekit-plugin .skc-service img { height: 24px; width: 24px; }
.googlesitekit-plugin .skc-service--off img { filter: grayscale(1); opacity: 0.3; }
.googlesitekit-plugin .skc-services__error { color: #6c726e; font-size: 14px; }
.googlesitekit-plugin .skc-site-row__action { align-items: center; color: #3c7251; display: flex; font-size: 14px; font-weight: 500; gap: 4px; justify-content: flex-end; white-space: nowrap; }
/* The four numbers are separate grid columns on wide screens and one line on narrow ones. */
.googlesitekit-plugin .skc-site-row__stats { display: contents; }
.googlesitekit-plugin .skc-stat { align-items: flex-start; display: flex; flex-direction: column; gap: 4px; }
.googlesitekit-plugin .skc-stat__value { color: #161b18; font-family: "Google Sans Text", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 16px; font-weight: 500; }
.googlesitekit-plugin .skc-stat .googlesitekit-change-badge { margin: 0; padding: 0 4px; }
.googlesitekit-plugin .skc-stat__none { color: #6c726e; }
.googlesitekit-plugin .skc-main__actions { align-items: center; display: flex; gap: 16px; }
.googlesitekit-plugin .skc-main__title { align-items: center; display: flex; gap: 8px; }
.googlesitekit-plugin .skc-totals { display: grid; gap: 16px; grid-template-columns: repeat(4, 1fr); margin-bottom: 16px; }
.googlesitekit-plugin .skc-total { background: #fff; border-radius: 16px; display: flex; flex-direction: column; gap: 8px; padding: 20px 24px; }
.googlesitekit-plugin .skc-total__label { color: #6c726e; font-size: 14px; font-weight: 500; }
.googlesitekit-plugin .skc-total__value { align-items: center; display: flex; gap: 12px; min-height: 40px; }
.googlesitekit-plugin .skc-total__number { color: #161b18; font-family: "Google Sans Display", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 32px; font-weight: 400; line-height: 40px; }
.googlesitekit-plugin .skc-total .googlesitekit-change-badge { margin: 0; }
.googlesitekit-plugin .skc-total__meta { color: #6c726e; font-size: 12px; min-height: 16px; }
@media (max-width: 599px) {
	.googlesitekit-plugin .skc-totals { gap: 8px; grid-template-columns: repeat(2, 1fr); }
	.googlesitekit-plugin .skc-total { gap: 4px; padding: 12px 14px; }
	.googlesitekit-plugin .skc-total__label { font-size: 12px; }
	.googlesitekit-plugin .skc-total__value { align-items: flex-start; flex-direction: column; gap: 4px; min-height: 0; }
	.googlesitekit-plugin .skc-total__number { font-size: 22px; line-height: 28px; }
	.googlesitekit-plugin .skc-total__meta { display: none; }
}
.googlesitekit-plugin .skc-main__title h1 { margin: 0; }
.googlesitekit-plugin .skc-icon-button { align-items: center; border-radius: 50%; color: #6c726e; display: inline-flex; height: 28px; justify-content: center; width: 28px; }
.googlesitekit-plugin .skc-icon-button svg { height: 18px; transform: translateY(-1px); width: 18px; }
.googlesitekit-plugin .skc-icon-button:hover, .googlesitekit-plugin .skc-icon-button:focus { background: #ebeef0; color: #161b18; outline: none; }
.googlesitekit-plugin .skc-icon-button:focus-visible { outline: 2px solid #3c7251; }
.googlesitekit-plugin .mdc-button .mdc-button__icon { align-self: center; height: 14px; width: 14px; }
/* The columns fit with View dashboard from 1200px and without it from 1024px; below that each row stacks. */
@media (max-width: 1199px) {
	.googlesitekit-plugin .skc-site-list__head, .googlesitekit-plugin .skc-site-row { grid-template-columns: minmax(160px, 1fr) repeat(4, 92px) 248px; }
	.googlesitekit-plugin .skc-site-row__action, .googlesitekit-plugin .skc-site-list__head span:last-child { display: none; }
}
@media (max-width: 1023px) {
	.googlesitekit-plugin .skc-site-list__head { display: none; }
	.googlesitekit-plugin .skc-site-row { gap: 12px; grid-template-columns: 1fr; padding-bottom: 16px; padding-top: 16px; }
	.googlesitekit-plugin .skc-site-row__action { display: flex; justify-content: flex-start; }
	.googlesitekit-plugin .skc-site-row__stats { display: grid; gap: 12px 16px; grid-template-columns: repeat(4, minmax(0, 1fr)); max-width: 560px; }
	.googlesitekit-plugin .skc-stat::before { color: #6c726e; content: attr(data-label); font-size: 12px; }
}
@media (max-width: 599px) {
	.googlesitekit-plugin .skc-site-row__stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.googlesitekit-plugin .skc-muted { color: #6c726e; }
.googlesitekit-plugin .skc-empty { background: #fff; border-radius: 16px; padding: 24px; }
.googlesitekit-plugin .skc-back { display: inline-block; margin-bottom: 16px; }
.googlesitekit-plugin .skc-platforms { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); margin: 24px 0; }
@media (min-width: 1200px) {
	.googlesitekit-plugin .skc-platforms { grid-template-columns: repeat(6, 1fr); }
}
.googlesitekit-plugin .skc-platform { background: #fff; border: 2px solid transparent; border-radius: 16px; display: flex; flex-direction: column; gap: 4px; padding: 20px; position: relative; }
.googlesitekit-plugin .skc-platform--selected { border-color: #3c7251; }
.googlesitekit-plugin .skc-platform--soon .skc-platform__tile, .googlesitekit-plugin .skc-platform--soon .skc-platform__name, .googlesitekit-plugin .skc-platform--soon .skc-platform__description { opacity: 0.5; }
.googlesitekit-plugin .skc-platform__tile { align-items: center; border-radius: 12px; color: #fff; display: flex; font-family: "Google Sans Display", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 20px; font-weight: 500; height: 44px; justify-content: center; margin-bottom: 12px; width: 44px; }
.googlesitekit-plugin .skc-platform__name { color: #161b18; font-size: 16px; font-weight: 500; }
.googlesitekit-plugin .skc-platform__description { color: #6c726e; font-size: 14px; }
.googlesitekit-plugin .skc-platform .googlesitekit-badge { position: absolute; right: 16px; top: 16px; }
.googlesitekit-plugin .skc-card { background: #fff; border-radius: 16px; padding: 24px 32px 32px; }
.googlesitekit-plugin .skc-steps { color: #161b18; font-size: 16px; line-height: 1.5; margin: 16px 0 24px; padding-left: 20px; }
.googlesitekit-plugin .skc-steps li { margin-bottom: 12px; padding-left: 4px; }
.googlesitekit-plugin .skc-card__actions { align-items: center; display: flex; flex-wrap: wrap; gap: 16px; }
.googlesitekit-plugin .skc-card__note { color: #6c726e; font-size: 14px; margin: 16px 0 0; }
.googlesitekit-plugin .googlesitekit-header .skc-ai-button { align-items: center; color: #6c726e; display: inline-flex; justify-content: center; text-decoration: none; }
.googlesitekit-plugin .googlesitekit-header .skc-ai-button--current { background: #ebeef0; }
.googlesitekit-plugin .skc-ai-intro { max-width: 720px; }
.googlesitekit-plugin .skc-ai-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); margin-top: 16px; }
.googlesitekit-plugin .skc-ai-grid .skc-card { padding: 24px; }
.googlesitekit-plugin .skc-card h2 { margin: 0 0 8px; }
.googlesitekit-plugin .skc-card p { color: #161b18; font-size: 14px; line-height: 1.5; margin: 0 0 12px; }
.googlesitekit-plugin .skc-card .skc-steps { font-size: 14px; margin: 8px 0 0; }
.googlesitekit-plugin .skc-card .skc-steps li { margin-bottom: 8px; }
.googlesitekit-plugin .skc-code { align-items: center; background: #f3f5f4; border-radius: 8px; display: flex; gap: 8px; margin: 8px 0 16px; padding: 6px 6px 6px 14px; }
.googlesitekit-plugin .skc-code code { background: none; color: #161b18; flex: 1; font-family: "Roboto Mono", Menlo, Consolas, monospace; font-size: 13px; overflow-wrap: anywhere; padding: 6px 0; }
.googlesitekit-plugin .skc-code .mdc-button { flex-shrink: 0; }
.googlesitekit-plugin .skc-url-card, .googlesitekit-plugin .skc-section-card { margin-top: 24px; }
.googlesitekit-plugin .skc-url-card .skc-code { margin-bottom: 0; max-width: 720px; }
.googlesitekit-plugin .skc-card .skc-notice { background: #fef7e0; border-radius: 8px; color: #161b18; font-size: 14px; line-height: 1.5; margin: 12px 0 0; max-width: 720px; padding: 12px 16px; }
.googlesitekit-plugin .skc-tools { display: grid; gap: 12px; list-style: none; margin: 8px 0 0; padding: 0; }
.googlesitekit-plugin .skc-tools li { font-size: 14px; line-height: 1.5; }
.googlesitekit-plugin .skc-tools code { background: #f3f5f4; border-radius: 4px; font-family: "Roboto Mono", Menlo, Consolas, monospace; font-size: 13px; margin-right: 8px; padding: 2px 6px; }
.googlesitekit-plugin .skc-tab-bar { border-bottom: 1px solid #ebeef0; margin: 4px -16px 16px; }
/* Site Kit's widget tabs indent the first tab for a widget's own padding. Here the first label lines up with the card's text. */
.googlesitekit-plugin .skc-tab-bar .mdc-tab-scroller__scroll-content { padding-left: 0; }
.googlesitekit-plugin .skc-tab-bar .mdc-tab { padding-left: 16px; padding-right: 16px; }
.googlesitekit-plugin .skc-tab-bar .mdc-tab-scroller__scroll-area { overflow-x: auto; scrollbar-width: none; }
.googlesitekit-plugin .skc-tab-panel { max-width: 720px; }
.googlesitekit-plugin .skc-card .skc-card__note { color: #6c726e; margin: 16px 0 0; }
.googlesitekit-plugin .skc-tab-bar .mdc-tab { flex: 0 0 auto; }
.googlesitekit-plugin .skc-prompt { color: #6c726e; display: block; font-style: italic; }
`;

// Site Kit's badge, in its experimental variant.
const POC_BADGE =
	'<span class="googlesitekit-typography googlesitekit-badge googlesitekit-badge--experimental googlesitekit-badge--has-left-spacing googlesitekit-typography--label googlesitekit-typography--small">PoC</span>';

function renderLogo() {
	return `<div class="googlesitekit-logo skc-logo" aria-hidden="true">${ LOGO_G }${ LOGO_SITE_KIT }<span class="skc-logo__cloud">Cloud</span></div>`;
}

function avatarURL( session ) {
	if ( session.picture ) {
		return session.picture;
	}

	// An initial on a Site Kit green circle, for accounts without a picture.
	const initial = escapeHTML( ( session.name || session.email ).charAt( 0 ).toUpperCase() );
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#3c7251"/><text x="50" y="66" font-family="Arial, sans-serif" font-size="46" fill="#fff" text-anchor="middle">${ initial }</text></svg>`;
	return `data:image/svg+xml,${ encodeURIComponent( svg ) }`;
}

// Site Kit's user menu, with the signed-in Google account and a sign-out item in place of
// Site Kit's Manage Sites and Disconnect.
function renderUserMenu( session ) {
	const avatar = escapeHTML( avatarURL( session ) );

	return `<div class="googlesitekit-user-selector googlesitekit-dropdown-menu googlesitekit-dropdown-menu__icon-menu mdc-menu-surface--anchor skc-user-menu">
<button class="mdc-button googlesitekit-header__dropdown mdc-button--dropdown googlesitekit-border-radius-round--tablet googlesitekit-border-radius-round--phone googlesitekit-border-radius-round googlesitekit-button-icon skc-menu-button" aria-label="Account" aria-haspopup="menu" aria-expanded="false" aria-controls="skc-user-menu">
<i class="mdc-button__icon mdc-button__account" aria-hidden="true"><img class="mdc-button__icon--image" src="${ avatar }" alt="User Avatar" referrerpolicy="no-referrer"></i>
</button>
<div class="mdc-menu mdc-menu-surface googlesitekit-user-menu" style="transform-origin: right top; right: 0px; top: 0px;">
<ul aria-hidden="true" aria-orientation="vertical" class="mdc-list" id="skc-user-menu" role="menu" tabindex="-1">
<li><div class="googlesitekit-user-menu__details" aria-label="Google account">
<img class="googlesitekit-user-menu__details-avatar" src="${ avatar }" alt="" referrerpolicy="no-referrer">
<div class="googlesitekit-user-menu__details-info">
<p class="googlesitekit-typography googlesitekit-user-menu__details-info__name googlesitekit-typography--label googlesitekit-typography--medium">${ escapeHTML(
		session.name || session.email
	) }</p>
<p class="googlesitekit-typography googlesitekit-user-menu__details-info__email googlesitekit-typography--body googlesitekit-typography--small" aria-label="Email">${ escapeHTML(
		session.email
	) }</p>
</div>
</div></li>
<li class="mdc-list-item" role="none"><a class="googlesitekit-user-menu__item" href="/logout" role="menuitem" tabindex="-1"><div class="googlesitekit-user-menu__item-icon">${ SIGN_OUT_ICON }</div><span class="googlesitekit-user-menu__item-label">Sign out</span></a></li>
</ul>
</div>
</div>`;
}

// Site Kit's date range selector. Each choice reloads the page with ?days=N.
function renderDateRangeMenu( days ) {
	const items = DATE_RANGES.map(
		( range ) =>
			`<li class="mdc-list-item${ range === days ? ' mdc-list-item--selected' : '' }" role="none"><a class="mdc-list-item__text skc-menu-link" href="/?days=${ range }" role="menuitem" tabindex="-1"${
				range === days ? ' aria-current="true"' : ''
			}>Last ${ range } days</a></li>`
	).join( '' );

	return `<div class="googlesitekit-date-range-selector googlesitekit-dropdown-menu mdc-menu-surface--anchor">
<button class="mdc-button mdc-button--dropdown googlesitekit-header__dropdown googlesitekit-header__date-range-selector-menu googlesitekit-border-radius-round--phone googlesitekit-button-icon--phone skc-menu-button" aria-haspopup="menu" aria-expanded="false" aria-controls="date-range-selector-menu" title="Date range">${ DATE_RANGE_ICON }<span class="mdc-button__label">Last ${ days } days</span></button>
<div class="mdc-menu mdc-menu-surface googlesitekit-width-auto" style="transform-origin: right top; right: 0px; top: 0px;">
<ul aria-hidden="true" aria-orientation="vertical" class="mdc-list" id="date-range-selector-menu" role="menu" tabindex="-1">${ items }</ul>
</div>
</div>`;
}

function renderHelpLink( href, icon, label ) {
	return `<li class="googlesitekit-help-menu-link mdc-list-item" role="none" tabindex="-1"><a aria-label="${ label } (opens in a new tab)" class="googlesitekit-cta-link mdc-list-item__text" href="${ href }" rel="noopener noreferrer" target="_blank" role="menuitem" tabindex="-1"><span class="googlesitekit-icon-wrapper" style="margin-right: 5px;">${ icon }</span><span class="googlesitekit-cta-link__contents">${ label }</span></a></li>`;
}

// A header icon button, like the help menu's, to the page that connects AI apps over MCP.
function renderAIButton( { current = false } = {} ) {
	return `<a class="mdc-button googlesitekit-header__dropdown googlesitekit-border-radius-round googlesitekit-button-icon skc-ai-button${
		current ? ' skc-ai-button--current' : ''
	}" href="/connect-ai" title="Connect AI apps" aria-label="Connect AI apps"${ current ? ' aria-current="page"' : '' }>${ AI_ICON }</a>`;
}

// Site Kit's help menu, without the items that need a site, such as the feature tour.
function renderHelpMenu() {
	return `<div class="googlesitekit-dropdown-menu googlesitekit-dropdown-menu__icon-menu mdc-menu-surface--anchor">
<button class="mdc-button googlesitekit-header__dropdown googlesitekit-border-radius-round googlesitekit-button-icon googlesitekit-help-menu__button mdc-button--dropdown skc-menu-button" aria-label="Help" title="Help" aria-haspopup="menu" aria-expanded="false" aria-controls="googlesitekit-help-menu">${ HELP_ICON }</button>
<div class="mdc-menu mdc-menu-surface googlesitekit-width-auto googlesitekit-help-menu" style="transform-origin: right top; right: 0px; top: 0px;">
<ul aria-hidden="true" aria-orientation="vertical" class="mdc-list" id="googlesitekit-help-menu" role="menu" tabindex="-1">
${ renderHelpLink( 'https://sitekit.withgoogle.com/documentation/', DOCUMENTATION_ICON, 'Browse documentation' ) }
${ renderHelpLink( 'https://wordpress.org/support/plugin/google-site-kit/', SUPPORT_ICON, 'Get free support' ) }
${ renderHelpLink( 'https://wordpress.org/support/plugin/google-site-kit/reviews/', FEEDBACK_ICON, 'Send feedback' ) }
</ul>
</div>
</div>`;
}

// Opens and closes the cloud's menus the way Site Kit's Material menus do.
const MENU_SCRIPT = `<script>
( function () {
	function close( except ) {
		document.querySelectorAll( '.skc-menu-button[aria-expanded="true"]' ).forEach( function ( button ) {
			if ( button !== except ) {
				toggle( button, false );
			}
		} );
	}

	function toggle( button, open ) {
		var menu = button.nextElementSibling;
		button.setAttribute( 'aria-expanded', open ? 'true' : 'false' );
		menu.classList.toggle( 'mdc-menu-surface--open', open );
		menu.querySelector( '.mdc-list' ).setAttribute( 'aria-hidden', open ? 'false' : 'true' );
	}

	document.addEventListener( 'click', function ( event ) {
		var button = event.target.closest && event.target.closest( '.skc-menu-button' );
		if ( button ) {
			close( button );
			toggle( button, button.getAttribute( 'aria-expanded' ) !== 'true' );
			return;
		}
		if ( ! ( event.target.closest && event.target.closest( '.mdc-menu-surface--open' ) ) ) {
			close();
		}
	} );

	document.addEventListener( 'keydown', function ( event ) {
		if ( event.key === 'Escape' ) {
			close();
		}
	} );
} )();
</script>`;

// Site Kit's header, with the Site Kit Cloud logo.
function renderHeader( { session = null, siteName = '', days = 0, page = '' } = {} ) {
	return `<header class="googlesitekit-header">
<div class="mdc-layout-grid"><div class="mdc-layout-grid__inner">
<div class="googlesitekit-header__logo mdc-layout-grid__cell mdc-layout-grid__cell--align-middle mdc-layout-grid__cell--span-2-desktop mdc-layout-grid__cell--span-2-tablet mdc-layout-grid__cell--span-1-phone">
<a class="googlesitekit-cta-link googlesitekit-header__logo-link" href="/" aria-label="Go to all sites"><span class="googlesitekit-cta-link__contents">${ renderLogo() }</span></a>${ POC_BADGE }
${ siteName ? `<span class="skc-site-name">${ escapeHTML( siteName ) }</span>` : '' }
<span class="screen-reader-text">Site Kit Cloud</span>
</div>
<div class="googlesitekit-header__children mdc-layout-grid__cell mdc-layout-grid__cell--align-middle mdc-layout-grid__cell--span-10-desktop mdc-layout-grid__cell--span-6-tablet mdc-layout-grid__cell--span-3-phone">
${ session && days ? renderDateRangeMenu( days ) : '' }${
	session ? renderAIButton( { current: page === 'connect-ai' } ) + renderHelpMenu() + renderUserMenu( session ) : ''
}
</div>
</div></div>
</header>`;
}

function renderPage( { title, body, bodyClass = '' } ) {
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ escapeHTML( title ) }</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${ FONTS_URL }">
<link rel="stylesheet" href="/static/site-kit/admin.css">
<style>${ CLOUD_STYLES }${ PAGE_STYLES }</style>
${ MENU_SCRIPT }
</head>
<body class="${ bodyClass }">
<div class="googlesitekit-plugin">
${ body }
</div>
</body>
</html>`;
}

// The sign-in page, laid out like Site Kit's setup splash screen.
export function renderLogin( { clientID, devLogin, next = '/' } ) {
	const google = clientID
		? `<script src="https://accounts.google.com/gsi/client" async></script>
<script>
function skcOnCredential( response ) {
	fetch( '/auth/google', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify( { credential: response.credential } ),
	} ).then( function ( result ) {
		if ( result.ok ) {
			window.location.href = ${ JSON.stringify( next ).replace( /</g, '\\u003c' ) };
		} else {
			document.getElementById( 'skc-error' ).textContent = 'Sign-in failed. Try again.';
		}
	} );
}
</script>
<div id="g_id_onload" data-client_id="${ escapeHTML(
				clientID
		  ) }" data-callback="skcOnCredential" data-auto_prompt="false"></div>
<div class="g_id_signin" data-type="standard" data-theme="outline" data-size="large" data-shape="pill" data-text="signin_with" data-logo_alignment="left"></div>`
		: '<p class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--medium">Google sign-in is not set up. Set GOOGLE_CLIENT_ID.</p>';

	const dev = devLogin
		? `<form class="skc-dev-signin" method="post" action="/auth/dev">
<p class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--small">Development sign-in, without Google</p>
<input type="hidden" name="next" value="${ escapeHTML( next ) }">
<input type="email" name="email" placeholder="Google account email" required>
<button class="mdc-button mdc-button--tertiary" type="submit"><span class="mdc-button__label">Sign in</span></button>
</form>`
		: '';

	return renderPage( {
		title: 'Sign in · Site Kit Cloud',
		bodyClass: 'googlesitekit-setup-flow',
		body: `${ renderHeader() }
<div class="googlesitekit-setup googlesitekit-initial-setup">
<div class="googlesitekit-layout">
<section class="googlesitekit-splash">
<div class="mdc-layout-grid">
<div class="mdc-layout-grid__inner googlesitekit-setup__content">
<div class="mdc-layout-grid__cell mdc-layout-grid__cell--span-6-desktop mdc-layout-grid__cell--span-8-tablet mdc-layout-grid__cell--span-4-phone">
<h1 class="googlesitekit-typography googlesitekit-setup__title googlesitekit-typography--headline googlesitekit-typography--medium">Welcome to Site Kit Cloud</h1>
<p class="googlesitekit-typography googlesitekit-setup__description googlesitekit-typography--body googlesitekit-typography--medium">See Site Kit for all your sites in one place. Sign in with the Google account you use with Site Kit, and every site it's connected to shows up here.</p>
<div class="skc-signin">${ google }</div>
<p id="skc-error" class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--small skc-error"></p>
${ dev }
</div>
<div class="googlesitekit-setup__screenshot mdc-layout-grid__cell mdc-layout-grid__cell--span-6-desktop mdc-layout-grid__cell--span-8-tablet mdc-layout-grid__cell--span-4-phone">
${ SPLASH_BACKGROUND.replace( 'width="595"', 'width="508"' ) }
<div class="googlesitekit-setup__splash-graphic-screenshot">
<picture>
<source media="(max-width: 960px)" srcset="/static/site-kit/splash-screenshot-mobile.svg">
<img src="/static/site-kit/splash-screenshot.svg" alt="" width="675" height="921">
</picture>
</div>
</div>
</div>
</div>
</section>
</div>
</div>`,
	} );
}

// Asks the signed-in person whether an AI app may read their sites' stats over MCP.
export function renderConsent( { session, clientName, redirectHost, fields } ) {
	const hidden = Object.entries( fields )
		.filter( ( [ name ] ) => name !== 'decision' )
		.map(
			( [ name, value ] ) =>
				`<input type="hidden" name="${ escapeHTML( name ) }" value="${ escapeHTML( value ) }">`
		)
		.join( '\n' );

	return renderPage( {
		title: 'Allow access · Site Kit Cloud',
		bodyClass: 'googlesitekit-setup-flow',
		body: `${ renderHeader( { session } ) }
<div class="googlesitekit-setup googlesitekit-initial-setup">
<div class="googlesitekit-layout">
<section class="googlesitekit-splash">
<div class="mdc-layout-grid">
<div class="mdc-layout-grid__inner googlesitekit-setup__content">
<div class="mdc-layout-grid__cell mdc-layout-grid__cell--span-6-desktop mdc-layout-grid__cell--span-8-tablet mdc-layout-grid__cell--span-4-phone">
<h1 class="googlesitekit-typography googlesitekit-setup__title googlesitekit-typography--headline googlesitekit-typography--medium">Allow ${ escapeHTML( clientName ) } to see your sites' stats?</h1>
<p class="googlesitekit-typography googlesitekit-setup__description googlesitekit-typography--body googlesitekit-typography--medium">It will be able to read the Site Kit numbers of every site you can see here, as ${ escapeHTML( session.email ) }: visitors, page views, search clicks and impressions. It can't change anything.</p>
<p class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--small skc-consent-host">You'll go back to <strong>${ escapeHTML( redirectHost ) }</strong>. Only allow apps you trust.</p>
<form class="skc-consent" method="post" action="/oauth/authorize">
${ hidden }
<button class="mdc-button mdc-button--raised" type="submit" name="decision" value="allow"><span class="mdc-button__label">Allow</span></button>
<button class="mdc-button mdc-button--tertiary" type="submit" name="decision" value="deny"><span class="mdc-button__label">Cancel</span></button>
</form>
</div>
<div class="googlesitekit-setup__screenshot mdc-layout-grid__cell mdc-layout-grid__cell--span-6-desktop mdc-layout-grid__cell--span-8-tablet mdc-layout-grid__cell--span-4-phone">
${ SPLASH_BACKGROUND.replace( 'width="595"', 'width="508"' ) }
<div class="googlesitekit-setup__splash-graphic-screenshot">
<picture>
<source media="(max-width: 960px)" srcset="/static/site-kit/splash-screenshot-mobile.svg">
<img src="/static/site-kit/splash-screenshot.svg" alt="" width="675" height="921">
</picture>
</div>
</div>
</div>
</div>
</section>
</div>
</div>`,
	} );
}

// The services shown for each site, in Site Kit's order, with their icon in static/site-kit/modules.
const SERVICES = [
	{ slug: 'search-console', name: 'Search Console', icon: 'search-console' },
	{ slug: 'analytics-4', name: 'Analytics', icon: 'analytics' },
	{ slug: 'pagespeed-insights', name: 'PageSpeed Insights', icon: 'pagespeed-insights' },
	{ slug: 'adsense', name: 'AdSense', icon: 'adsense' },
	{ slug: 'ads', name: 'Ads', icon: 'ads' },
	{ slug: 'tagmanager', name: 'Tag Manager', icon: 'tagmanager' },
	{ slug: 'reader-revenue-manager', name: 'Reader Revenue Manager', icon: 'reader-revenue-manager' },
	{ slug: 'sign-in-with-google', name: 'Sign in with Google', icon: 'sign-in-with-google' },
];

const AVATAR_COLORS = [ '#3c7251', '#1967d2', '#b8590d', '#8e24aa', '#c5221f', '#00796b' ];

const CHEVRON_ICON =
	'<svg width="20" height="20" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" focusable="false"><path d="M504-480 320-664l56-56 240 240-240 240-56-56 184-184Z"/></svg>';

function avatarColor( id ) {
	let hash = 0;
	for ( const char of id ) {
		hash = ( hash * 31 + char.charCodeAt( 0 ) ) >>> 0;
	}
	return AVATAR_COLORS[ hash % AVATAR_COLORS.length ];
}

function renderServices( modules ) {
	if ( ! modules ) {
		return '<span class="skc-services__error">Couldn\'t load services</span>';
	}

	const bySlug = Object.fromEntries( modules.map( ( module ) => [ module.slug, module ] ) );

	return SERVICES.map( ( { slug, name, icon } ) => {
		const connected = !! bySlug[ slug ]?.connected;
		const state = connected ? 'on' : 'off';
		const label = connected ? 'Connected' : 'Not connected';

		return `<span class="skc-service skc-service--${ state }" title="${ name }: ${ label }"><img src="/static/site-kit/modules/${ icon }.svg" alt="${ name }: ${ label }" width="24" height="24"></span>`;
	} ).join( '' );
}

// Site Kit's loading placeholder, shown until a site's numbers arrive.
const STAT_PLACEHOLDER =
	'<span class="googlesitekit-preview-block" style="width: 56px; height: 20px;"><span class="googlesitekit-preview-block__wrapper"></span></span>';

// Loads each site's numbers after the page shows, so a slow site doesn't hold up the list.
const STATS_SCRIPT = `<script>
( function () {
	var format = new Intl.NumberFormat( 'en', { notation: 'compact', maximumFractionDigits: 1 } );
	var days = Number( document.querySelector( '[data-days]' ).dataset.days );
	var missing = {
		visitors: 'Analytics isn\\'t connected',
		pageviews: 'Analytics isn\\'t connected',
		clicks: 'Search Console isn\\'t connected',
		impressions: 'Search Console isn\\'t connected',
	};

	function changeBadge( stat ) {
		if ( ! ( stat.previous > 0 ) ) {
			return '';
		}

		var change = Math.round( ( ( stat.current - stat.previous ) / stat.previous ) * 100 );
		var modifier = change < 0 ? ' googlesitekit-change-badge--negative' : change === 0 ? ' googlesitekit-change-badge--zero' : '';
		return '<span class="googlesitekit-change-badge' + modifier + '" title="Compared with the ' + days + ' days before">' + ( change > 0 ? '+' : '' ) + change + '%</span>';
	}

	function render( cell, stat ) {
		if ( ! stat ) {
			cell.innerHTML = '<span class="skc-stat__none" title="' + missing[ cell.dataset.stat ] + '">—</span>';
			return;
		}

		cell.innerHTML = '<span class="skc-stat__value">' + format.format( stat.current ) + '</span>' + changeBadge( stat );
	}

	// All-sites totals: each number adds up the sites that have it, once every site has answered.
	var rows = document.querySelectorAll( '.skc-site-row[data-site]' );
	var pending = rows.length;
	var totals = {};

	function addToTotals( stats ) {
		Object.keys( missing ).forEach( function ( key ) {
			var stat = stats[ key ];
			if ( ! stat ) {
				return;
			}
			totals[ key ] = totals[ key ] || { current: 0, previous: 0, sites: 0 };
			totals[ key ].current += stat.current;
			totals[ key ].previous += stat.previous;
			totals[ key ].sites += 1;
		} );
	}

	function renderTotals() {
		document.querySelectorAll( '[data-total]' ).forEach( function ( card ) {
			var total = totals[ card.dataset.total ];
			var value = card.querySelector( '.skc-total__value' );
			var meta = card.querySelector( '.skc-total__meta' );

			if ( ! total ) {
				value.innerHTML = '<span class="skc-stat__none">—</span>';
				meta.textContent = missing[ card.dataset.total ] + ' on any site';
				return;
			}

			value.innerHTML = '<span class="skc-total__number">' + format.format( total.current ) + '</span>' + changeBadge( total );
			meta.textContent = 'Across ' + total.sites + ( total.sites === 1 ? ' site' : ' sites' );
		} );
	}

	rows.forEach( function ( row ) {
		var cells = row.querySelectorAll( '[data-stat]' );

		fetch( '/api/stats/' + encodeURIComponent( row.dataset.site ) + '?days=' + days + ( /[?&]refresh=/.test( window.location.search ) ? '&refresh=1' : '' ) )
			.then( function ( response ) {
				return response.ok ? response.json() : {};
			} )
			.catch( function () {
				return {};
			} )
			.then( function ( stats ) {
				cells.forEach( function ( cell ) {
					render( cell, stats[ cell.dataset.stat ] );
				} );
				addToTotals( stats );
				pending -= 1;
				if ( pending === 0 ) {
					renderTotals();
				}
			} );
	} );
} )();
</script>`;

function renderTotal( key, label ) {
	return `<div class="skc-total" data-total="${ key }">
<span class="skc-total__label">${ label }</span>
<span class="skc-total__value">${ STAT_PLACEHOLDER.replace( 'width: 56px; height: 20px;', 'width: 96px; height: 36px;' ) }</span>
<span class="skc-total__meta"></span>
</div>`;
}

function renderSiteRow( site ) {
	const host = new URL( site.homeURL ).host;

	return `<a class="skc-site-row" href="/sites/${ encodeURIComponent( site.id ) }" data-site="${ escapeHTML( site.id ) }">
<span class="skc-site-row__site">
<span class="skc-site-row__avatar" style="background: ${ avatarColor( site.id ) }" aria-hidden="true">${ escapeHTML(
		site.name.charAt( 0 ).toUpperCase()
	) }</span>
<span class="skc-site-row__text"><span class="skc-site-row__name">${ escapeHTML(
		site.name
	) }</span>${
		site.name === host
			? ''
			: `<span class="skc-site-row__url">${ escapeHTML( host ) }</span>`
	}</span>
</span>
<span class="skc-site-row__stats">
<span class="skc-stat" data-stat="visitors" data-label="Visitors">${ STAT_PLACEHOLDER }</span>
<span class="skc-stat" data-stat="pageviews" data-label="Page views">${ STAT_PLACEHOLDER }</span>
<span class="skc-stat" data-stat="clicks" data-label="Search clicks">${ STAT_PLACEHOLDER }</span>
<span class="skc-stat" data-stat="impressions" data-label="Impressions">${ STAT_PLACEHOLDER }</span>
</span>
<span class="skc-services">${ renderServices( site.modules ) }</span>
<span class="skc-site-row__action">View dashboard${ CHEVRON_ICON }</span>
</a>`;
}

export function renderSiteList( { session, sites, days } ) {
	const list = sites.length
		? `<div class="skc-totals" aria-live="polite" data-days="${ days }">
${ renderTotal( 'visitors', 'Visitors' ) }
${ renderTotal( 'pageviews', 'Page views' ) }
${ renderTotal( 'clicks', 'Search clicks' ) }
${ renderTotal( 'impressions', 'Impressions' ) }
</div>
<div class="skc-site-list">
<div class="skc-site-list__head" aria-hidden="true"><span>Site</span><span>Visitors</span><span>Page views</span><span>Search clicks</span><span>Impressions</span><span>Services</span><span></span></div>
${ sites.map( renderSiteRow ).join( '' ) }
</div>`
		: `<div class="skc-empty">
<p class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--large">No sites yet.</p>
<p class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--medium">Sites show up here once they have the Site Kit Cloud Assistant plugin and Site Kit is connected to ${ escapeHTML(
				session.email
		  ) }.</p>
</div>`;

	return renderPage( {
		title: 'Site Kit Cloud',
		body: `${ renderHeader( { session, days } ) }
<main class="skc-main mdc-layout-grid">
<div class="skc-main__intro">
<div class="skc-main__title">
<h1 class="googlesitekit-typography googlesitekit-typography--headline googlesitekit-typography--small">Sites <span class="skc-muted">${
			sites.length
		}</span></h1>
<a class="skc-icon-button" href="/?days=${ days }&amp;refresh=1" aria-label="Refresh sites" title="Refresh sites">${ REFRESH_ICON }</a>
</div>
<div class="skc-main__actions">
<a class="mdc-button mdc-button--raised" href="/add-site">${ PLUS_ICON }<span class="mdc-button__label">Add site</span></a>
</div>
</div>
${ list }
</main>
${ sites.length ? STATS_SCRIPT : '' }`,
	} );
}

// Platforms a site can connect from. Only WordPress works today.
const PLATFORMS = [
	{ name: 'WordPress', initial: 'W', color: '#3c7251', description: 'With the Site Kit plugin', available: true },
	{ name: 'Blogger', initial: 'B', color: '#ff5722', description: 'A connector for blogs' },
	{ name: 'Shopify', initial: 'S', color: '#5e8e3e', description: 'An app for Shopify stores' },
	{ name: 'Webflow', initial: 'W', color: '#1967d2', description: 'An app for Webflow sites' },
	{ name: 'Next.js', initial: 'N', color: '#161b18', description: 'A package for Next.js sites' },
	{ name: 'Astro', initial: 'A', color: '#8e24aa', description: 'An integration for Astro sites' },
];

function renderPlatform( { name, initial, color, description, available } ) {
	return `<div class="skc-platform ${ available ? 'skc-platform--selected' : 'skc-platform--soon' }" role="listitem"${
		available ? '' : ' aria-disabled="true"'
	}>
<span class="skc-platform__tile" style="background: ${ color }" aria-hidden="true">${ initial }</span>
<span class="skc-platform__name">${ name }</span>
<span class="skc-platform__description">${ description }</span>
${
	available
		? ''
		: '<span class="googlesitekit-typography googlesitekit-badge googlesitekit-badge--announcement googlesitekit-typography--label googlesitekit-typography--small">Coming soon</span>'
}
</div>`;
}

export function renderAddSite( { session } ) {
	return renderPage( {
		title: 'Add a site · Site Kit Cloud',
		body: `${ renderHeader( { session } ) }
<main class="skc-main mdc-layout-grid">
<a class="googlesitekit-cta-link skc-back" href="/"><span class="googlesitekit-cta-link__contents">← All sites</span></a>
<h1 class="googlesitekit-typography googlesitekit-typography--headline googlesitekit-typography--small">Add a site</h1>
<p class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--medium skc-muted">Site Kit Cloud works with sites on any platform. Choose where your site runs.</p>
<div class="skc-platforms" role="list">${ PLATFORMS.map( renderPlatform ).join( '' ) }</div>
<section class="skc-card">
<h2 class="googlesitekit-typography googlesitekit-typography--title googlesitekit-typography--large">Connect a WordPress site</h2>
<ol class="skc-steps">
<li><strong>Set up Site Kit.</strong> Install Site Kit by Google on your site and connect it to ${ escapeHTML(
			session.email
		) }.</li>
<li><strong>Install the Site Kit Cloud Assistant.</strong> Download it, then upload it in WordPress under Plugins › Add New › Upload Plugin.</li>
<li><strong>Activate it.</strong> Your site shows up in your list right after.</li>
</ol>
<div class="skc-card__actions">
<a class="mdc-button mdc-button--raised" href="/static/downloads/sk-cloud-assistant.zip" download><span class="mdc-button__label">Download the assistant</span></a>
<a class="mdc-button mdc-button--tertiary" href="/?refresh=1"><span class="mdc-button__label">Back to sites</span></a>
</div>
<p class="skc-card__note">Your site has to be reachable from the internet, so Site Kit Cloud can connect to it.</p>
</section>
</main>`,
	} );
}

function renderCode( text ) {
	return `<div class="skc-code"><code>${ escapeHTML( text ) }</code><button class="mdc-button mdc-button--tertiary skc-copy" type="button" data-copy="${ escapeHTML(
		text
	) }"><span class="mdc-button__label">Copy</span></button></div>`;
}

const COPY_SCRIPT = `<script>
document.addEventListener( 'click', function ( event ) {
	var button = event.target.closest && event.target.closest( '.skc-copy' );
	if ( ! button ) {
		return;
	}
	navigator.clipboard.writeText( button.dataset.copy ).then( function () {
		var label = button.querySelector( '.mdc-button__label' );
		label.textContent = 'Copied';
		setTimeout( function () {
			label.textContent = 'Copy';
		}, 1500 );
	} );
} );
</script>`;

// Site Kit's Material tab bar, styled like its dashboard widget tabs, switching panels in a card.
function renderTabs( id, tabs ) {
	const buttons = tabs
		.map(
			( { label }, index ) => `<button class="mdc-tab${ index ? '' : ' mdc-tab--active' }" type="button" role="tab" id="${ id }-tab-${ index }" aria-controls="${ id }-panel-${ index }" aria-selected="${ ! index }" tabindex="${ index ? -1 : 0 }">
<span class="mdc-tab__content"><span class="mdc-tab__text-label">${ label }</span></span>
<span class="mdc-tab-indicator${ index ? '' : ' mdc-tab-indicator--active' }"><span class="mdc-tab-indicator__content mdc-tab-indicator__content--underline"></span></span>
</button>`
		)
		.join( '' );
	const panels = tabs
		.map(
			( { body }, index ) =>
				`<div class="skc-tab-panel" role="tabpanel" id="${ id }-panel-${ index }" aria-labelledby="${ id }-tab-${ index }"${ index ? ' hidden' : '' }>${ body }</div>`
		)
		.join( '' );

	return `<div class="mdc-tab-bar googlesitekit-widget-tab-bar skc-tab-bar" role="tablist"><div class="mdc-tab-scroller"><div class="mdc-tab-scroller__scroll-area"><div class="mdc-tab-scroller__scroll-content">${ buttons }</div></div></div></div>${ panels }`;
}

const TABS_SCRIPT = `<script>
document.addEventListener( 'click', function ( event ) {
	var tab = event.target.closest && event.target.closest( '.skc-tab-bar .mdc-tab' );
	if ( ! tab ) {
		return;
	}
	tab.closest( '.skc-tab-bar' ).querySelectorAll( '.mdc-tab' ).forEach( function ( other ) {
		var active = other === tab;
		other.classList.toggle( 'mdc-tab--active', active );
		other.setAttribute( 'aria-selected', String( active ) );
		other.tabIndex = active ? 0 : -1;
		other.querySelector( '.mdc-tab-indicator' ).classList.toggle( 'mdc-tab-indicator--active', active );
		document.getElementById( other.getAttribute( 'aria-controls' ) ).hidden = ! active;
	} );
} );
</script>`;

// How to connect AI apps to the cloud's MCP server.
export function renderConnectAI( { session, mcpURL } ) {
	const isLocal = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test( mcpURL );

	return renderPage( {
		title: 'Connect AI apps · Site Kit Cloud',
		body: `${ renderHeader( { session, page: 'connect-ai' } ) }
<main class="skc-main mdc-layout-grid">
<a class="googlesitekit-cta-link skc-back" href="/"><span class="googlesitekit-cta-link__contents">← All sites</span></a>
<h1 class="googlesitekit-typography googlesitekit-typography--headline googlesitekit-typography--small">Connect AI apps</h1>
<p class="googlesitekit-typography googlesitekit-typography--body googlesitekit-typography--medium skc-muted skc-ai-intro">Ask Gemini, Claude, ChatGPT, and other AI apps how your sites are doing. They connect to Site Kit Cloud over MCP, sign in with your Google account, and can read the Site Kit stats of every site you see here. They can't change anything.</p>

<section class="skc-card skc-url-card">
<h2 class="googlesitekit-typography googlesitekit-typography--title googlesitekit-typography--large">Server URL</h2>
<p>Every app needs this URL. When an app connects, you sign in with Google and allow it.</p>
${ renderCode( mcpURL ) }
${
	isLocal
		? '<p class="skc-notice">This server runs on your computer, so only Gemini CLI, Claude Code, and other apps on this computer can reach it. Connect the Gemini, Claude, and ChatGPT apps to the deployed Site Kit Cloud instead.</p>'
		: ''
}
</section>

<section class="skc-card skc-section-card">
<h2 class="googlesitekit-typography googlesitekit-typography--title googlesitekit-typography--large">Set up your app</h2>
${ renderTabs( 'skc-apps', [
	{
		label: 'Gemini',
		body: `<p>In the Gemini app on the web. The connection then works on mobile too.</p>
<ol class="skc-steps">
<li>Open Customize › Connectors, or Settings › Connected apps, and choose Add a custom app.</li>
<li>Name it Site Kit Cloud and paste the server URL.</li>
<li>Sign in with Google and allow Gemini.</li>
</ol>`,
	},
	{
		label: 'Claude',
		body: `<p>On the web, desktop, and mobile apps.</p>
<ol class="skc-steps">
<li>Open Settings › Connectors and choose Add custom connector.</li>
<li>Name it Site Kit Cloud and paste the server URL.</li>
<li>Choose Connect, sign in with Google, and allow Claude.</li>
</ol>`,
	},
	{
		label: 'ChatGPT',
		body: `<p>On the web, with a plan that supports developer mode.</p>
<ol class="skc-steps">
<li>Open Settings › Apps › Advanced settings and turn on Developer mode.</li>
<li>Choose Create, name it Site Kit Cloud, paste the server URL, and choose OAuth.</li>
<li>Sign in with Google and allow ChatGPT.</li>
</ol>`,
	},
	{
		label: 'Gemini CLI',
		body: `<p>Add the server in your terminal:</p>
${ renderCode( `gemini mcp add --transport http site-kit-cloud ${ mcpURL }` ) }
<p>Then run <code>/mcp auth site-kit-cloud</code> in Gemini CLI to sign in.</p>`,
	},
	{
		label: 'Claude Code',
		body: `<p>Add the server in your terminal:</p>
${ renderCode( `claude mcp add --transport http --scope user site-kit-cloud ${ mcpURL }` ) }
<p>Then run <code>/mcp</code> in Claude Code, choose site-kit-cloud, and authenticate.</p>`,
	},
	{
		label: 'Other apps',
		body: `<p>Any app that supports remote MCP servers with OAuth can connect. Add the server URL where the app lists its MCP servers or connectors. It registers itself and asks you to sign in.</p>`,
	},
] ) }
<p class="skc-card__note">To disconnect an app, remove Site Kit Cloud from it.</p>
</section>

<section class="skc-card skc-url-card">
<h2 class="googlesitekit-typography googlesitekit-typography--title googlesitekit-typography--large">What you can ask</h2>
<p>Apps get ten read-only tools. Reports cover the last 7, 14, 28, or 90 days. Tools without a site answer for every site.</p>
<ul class="skc-tools">
<li><code>get_sites_overview</code> Visitors, page views, search clicks, and impressions for every site, with totals and the change from the period before.<span class="skc-prompt">"How did my sites do this week compared with last week?"</span></li>
<li><code>get_site_stats</code> The same numbers for one site.<span class="skc-prompt">"How is example.com doing in search over the last 90 days?"</span></li>
<li><code>list_sites</code> Your sites and the Google services each one has connected.<span class="skc-prompt">"Which of my sites don't have Search Console connected?"</span></li>
<li><code>get_top_queries</code> The search queries that bring the most clicks.<span class="skc-prompt">"What are people searching for to find my sites?"</span></li>
<li><code>get_top_pages</code> The most viewed pages.<span class="skc-prompt">"Which pages get the most views across my sites?"</span></li>
<li><code>get_traffic_sources</code> Where visitors come from, such as search, social, or referrals.<span class="skc-prompt">"Where does example.com's traffic come from?"</span></li>
<li><code>get_page_speed</code> PageSpeed Insights scores and Core Web Vitals. It checks the live page, so it takes a few seconds.<span class="skc-prompt">"Which of my sites is slowest on mobile?"</span></li>
<li><code>run_analytics_report</code> Any Google Analytics report, for questions the other tools don't cover.<span class="skc-prompt">"How many sessions did example.com get from each country?"</span></li>
<li><code>run_search_console_report</code> Any Search Console report by query, page, country, device, or date.<span class="skc-prompt">"How do clicks on mobile compare with desktop?"</span></li>
<li><code>run_adsense_report</code> AdSense earnings, for sites with AdSense connected.<span class="skc-prompt">"How much did my sites earn this month?"</span></li>
</ul>
</section>
</main>
${ COPY_SCRIPT }
${ TABS_SCRIPT }`,
	} );
}

// A site's Site Kit dashboard. Site Kit renders its own header there, so this script turns it into
// the cloud's header: the cloud logo and the site's name in place of Site Kit's logo, and the
// cloud's user and sign-out link in place of Site Kit's user menu, whose actions (such as
// Disconnect) would act on the site.
function renderHeaderAdapter( session, site ) {
	const logo = `${ renderLogo() }`;
	const siteName = `${ POC_BADGE }<span class="skc-site-name">${ escapeHTML( site.name ) }</span>`;

	return `<style>
.googlesitekit-plugin .googlesitekit-header__logo-link .googlesitekit-logo:not(.skc-logo),
.googlesitekit-plugin .googlesitekit-header .googlesitekit-user-selector:not(.skc-user-menu) { display: none; }
@media (min-width: 840px) {
	.googlesitekit-plugin .googlesitekit-header .googlesitekit-header__logo.mdc-layout-grid__cell { grid-column-end: span 4; }
	.googlesitekit-plugin .googlesitekit-header .googlesitekit-header__children.mdc-layout-grid__cell { grid-column-end: span 8; }
}
/* wp-admin pads its content on the left only, and Site Kit's full-width parts pull back by that
   much on the left, so this does the same. */
body.googlesitekit-standalone .googlesitekit-plugin { padding-left: 20px; }
.googlesitekit-plugin .googlesitekit-header .skc-ai-button { align-items: center; color: #6c726e; display: inline-flex; justify-content: center; }
body.googlesitekit-standalone .googlesitekit-plugin .googlesitekit-header { margin-left: -20px; padding-left: 20px; }
</style>
<script>
( function () {
	var logo = ${ JSON.stringify( logo ) };
	var siteName = ${ JSON.stringify( siteName ) };
	var user = ${ JSON.stringify( renderAIButton() + renderUserMenu( session ) ) };

	function adapt() {
		var link = document.querySelector( '.googlesitekit-header__logo-link' );
		if ( link && ! link.querySelector( '.skc-logo' ) ) {
			link.querySelector( '.googlesitekit-cta-link__contents' ).insertAdjacentHTML( 'beforeend', logo );
			link.setAttribute( 'aria-label', 'Go to all sites' );
			link.insertAdjacentHTML( 'afterend', siteName );
		}

		var children = document.querySelector( '.googlesitekit-header__children' );
		if ( children && ! children.querySelector( '.skc-user-menu' ) ) {
			children.insertAdjacentHTML( 'beforeend', user );
		}
	}

	// Site Kit's logo links to the site's wp-admin. In the cloud it goes back to the site list.
	document.addEventListener( 'click', function ( event ) {
		if ( event.target.closest && event.target.closest( '.googlesitekit-header__logo-link' ) ) {
			event.preventDefault();
			event.stopPropagation();
			window.location.href = '/';
		}
	}, true );

	new MutationObserver( adapt ).observe( document.documentElement, { childList: true, subtree: true } );
} )();
</script>`;
}

export function renderDashboardPage( { session, site, bootstrap, rootURL } ) {
	// Site Kit reads the REST root URL from _googlesitekitAPIFetchData when its scripts load.
	// This setter points it at the proxy before the site's inline data sets the global.
	const rootURLOverride = `(function () {
	var data;
	Object.defineProperty( window, '_googlesitekitAPIFetchData', {
		configurable: true,
		get: function () { return data; },
		set: function ( value ) {
			if ( value ) {
				value.rootURL = ${ JSON.stringify( rootURL ) };
			}
			data = value;
		},
	} );
})();`;

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${ escapeHTML( site.name ) } · Site Kit Cloud</title>
<script>${ rootURLOverride }</script>
${ bootstrap.styles }
<style>${ CLOUD_STYLES }</style>
${ MENU_SCRIPT }
${ renderHeaderAdapter( session, site ) }
</head>
<body class="wp-admin googlesitekit-standalone">
<div class="googlesitekit-plugin">
<div id="${ escapeHTML(
		bootstrap.mountID
	) }" data-view-only="" data-setup-module-slug="" data-intent-slug="" data-intent-code="" class="googlesitekit-page"></div>
</div>
${ bootstrap.scripts }
</body>
</html>`;
}
