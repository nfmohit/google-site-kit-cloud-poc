<?php
/**
 * Plugin Name:      Site Kit Cloud Assistant
 * Description:      Hackathon PoC. Connects this site to Site Kit Cloud so its Site Kit dashboard shows there.
 * Version:          0.2.1
 * Requires Plugins: google-site-kit
 *
 * @package SK_Cloud_Assistant
 */

namespace SK_Cloud_Assistant;

defined( 'ABSPATH' ) || exit;

const DASHBOARD_HOOK = 'toplevel_page_googlesitekit-dashboard';

// A new site connects to this cloud without any setup. The SK_CLOUD_URL constant and the field
// under Settings › General override it.
const DEFAULT_CLOUD_URL = 'https://site-kit-cloud-poc.web.app/';

const OPTION_CLOUD_URL = 'sk_cloud_url';
const OPTION_SECRET    = 'sk_cloud_assistant_secret';
const OPTION_STATUS    = 'sk_cloud_assistant_status';
const HEARTBEAT        = 'sk_cloud_assistant_heartbeat';
const ASSERTION_HEADER = 'HTTP_X_SK_CLOUD_ASSERTION';

/**
 * Gets the Site Kit Cloud URL this site connects to.
 *
 * @return string Cloud URL with a trailing slash, or an empty string.
 */
function get_cloud_url() {
	if ( defined( 'SK_CLOUD_URL' ) ) {
		$url = SK_CLOUD_URL;
	} else {
		$url = get_option( OPTION_CLOUD_URL ) ?: DEFAULT_CLOUD_URL;
	}

	return $url ? trailingslashit( $url ) : '';
}

/**
 * Gets the secret this site shares with the cloud, creating it on first use.
 *
 * @return string Secret.
 */
function get_secret() {
	$secret = get_option( OPTION_SECRET );

	if ( ! $secret ) {
		$secret = bin2hex( random_bytes( 32 ) );
		update_option( OPTION_SECRET, $secret, false );
	}

	return $secret;
}

/**
 * Signs a message with the shared secret.
 *
 * Each use has its own prefix, so a signature made for one use isn't valid for another.
 *
 * @param string $purpose Prefix for the use, such as "auth" or "verify".
 * @param string $message Message.
 * @return string Hex signature.
 */
function sign( $purpose, $message ) {
	return hash_hmac( 'sha256', $purpose . ':' . $message, get_secret() );
}

/*
 * Registration.
 *
 * The site sends the cloud its URLs and the shared secret. Before the cloud accepts them, it calls
 * the site's verify endpoint to check that the site holds that secret, so only the site's owner
 * can register it.
 */

/**
 * Registers this site with the cloud.
 *
 * @return true|\WP_Error True on success.
 */
function register_with_cloud() {
	$cloud_url = get_cloud_url();

	if ( ! $cloud_url ) {
		return new \WP_Error( 'sk_cloud_no_url', 'No Site Kit Cloud URL is set.' );
	}

	$response = wp_remote_post(
		$cloud_url . 'api/register',
		array(
			'timeout' => 15,
			'headers' => array( 'Content-Type' => 'application/json' ),
			'body'    => wp_json_encode(
				array(
					'name'    => get_bloginfo( 'name' ),
					'homeURL' => home_url( '/' ),
					'restURL' => get_rest_url(),
					'secret'  => get_secret(),
				)
			),
		)
	);

	if ( is_wp_error( $response ) ) {
		$result = $response;
	} elseif ( 200 !== wp_remote_retrieve_response_code( $response ) ) {
		$result = new \WP_Error(
			'sk_cloud_register_failed',
			sprintf( 'The cloud answered %d: %s', wp_remote_retrieve_response_code( $response ), wp_remote_retrieve_body( $response ) )
		);
	} else {
		$result = true;
	}

	update_option(
		OPTION_STATUS,
		array(
			'cloudURL' => $cloud_url,
			'time'     => time(),
			'error'    => is_wp_error( $result ) ? $result->get_error_message() : '',
		),
		false
	);
	set_transient( HEARTBEAT, 1, is_wp_error( $result ) ? 5 * MINUTE_IN_SECONDS : HOUR_IN_SECONDS );

	return $result;
}

// The cloud checks a new site by calling its verify endpoint, which doesn't exist until the plugin
// is active. WordPress marks the plugin active only after the activation hook runs, so registering
// here would fail. Clearing the heartbeat makes the next wp-admin page, the one WordPress loads
// right after activation, register instead.
register_activation_hook(
	__FILE__,
	function () {
		delete_transient( HEARTBEAT );
	}
);
add_action( 'update_option_' . OPTION_CLOUD_URL, __NAMESPACE__ . '\register_with_cloud' );
add_action( 'add_option_' . OPTION_CLOUD_URL, __NAMESPACE__ . '\register_with_cloud' );

// The site registers again every hour while someone uses wp-admin, or after 5 minutes when the last
// attempt failed. That keeps the site's name and URLs current in the cloud.
add_action(
	'admin_init',
	function () {
		if ( get_cloud_url() && ! get_transient( HEARTBEAT ) ) {
			register_with_cloud();
		}
	}
);

/*
 * Authentication.
 *
 * The cloud signs in its users with Google. For each request to this site it sends a short-lived
 * assertion of the user's Google email, signed with the shared secret. This site acts as the
 * WordPress user whose Site Kit profile has that email, which is the Google account they connected
 * to Site Kit.
 */

add_filter(
	'determine_current_user',
	function ( $user_id ) {
		if ( empty( $_SERVER[ ASSERTION_HEADER ] ) ) {
			return $user_id;
		}

		$assertion = sanitize_text_field( wp_unslash( $_SERVER[ ASSERTION_HEADER ] ) );
		$email     = verify_assertion( $assertion );

		return $email ? get_user_id_by_google_email( $email ) : $user_id;
	},
	30
);

/**
 * Checks an assertion from the cloud.
 *
 * @param string $assertion Base64url JSON payload, a dot, then the hex signature.
 * @return string|null The asserted email, or null when the assertion isn't valid.
 */
function verify_assertion( $assertion ) {
	$parts = explode( '.', $assertion );

	if ( 2 !== count( $parts ) || ! get_option( OPTION_SECRET ) ) {
		return null;
	}

	list( $payload, $signature ) = $parts;

	if ( ! hash_equals( sign( 'auth', $payload ), $signature ) ) {
		return null;
	}

	$data = json_decode( base64_decode( strtr( $payload, '-_', '+/' ) ), true ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode

	if (
		empty( $data['email'] ) ||
		empty( $data['exp'] ) ||
		$data['exp'] < time() ||
		$data['exp'] > time() + 10 * MINUTE_IN_SECONDS ||
		empty( $data['aud'] ) ||
		untrailingslashit( $data['aud'] ) !== untrailingslashit( home_url( '/' ) )
	) {
		return null;
	}

	return $data['email'];
}

/**
 * Finds the user whose Site Kit profile has a Google email.
 *
 * @param string $email Google account email.
 * @return int User ID, or 0 when no user has it.
 */
function get_user_id_by_google_email( $email ) {
	global $wpdb;

	$meta_key = $wpdb->get_blog_prefix() . 'googlesitekit_profile';
	$user_ids = get_users(
		array(
			'meta_key' => $meta_key, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			'fields'   => 'ID',
		)
	);

	foreach ( $user_ids as $user_id ) {
		$profile = get_user_meta( $user_id, $meta_key, true );

		if ( ! empty( $profile['email'] ) && 0 === strcasecmp( $profile['email'], $email ) ) {
			return (int) $user_id;
		}
	}

	return 0;
}

/*
 * REST routes.
 */

add_action(
	'rest_api_init',
	function () {
		$can_view_dashboard = function () {
			return current_user_can( 'googlesitekit_view_dashboard' );
		};

		register_rest_route(
			'sk-cloud/v1',
			'/verify',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'args'                => array(
					'challenge' => array(
						'required' => true,
						'type'     => 'string',
						'pattern'  => '^[a-f0-9]{64}$',
					),
				),
				'callback'            => function ( \WP_REST_Request $request ) {
					return array( 'signature' => sign( 'verify', $request['challenge'] ) );
				},
			)
		);

		register_rest_route(
			'sk-cloud/v1',
			'/me',
			array(
				'methods'             => 'GET',
				'permission_callback' => $can_view_dashboard,
				'callback'            => function () {
					return array(
						'name'    => get_bloginfo( 'name' ),
						'homeURL' => home_url( '/' ),
					);
				},
			)
		);

		register_rest_route(
			'sk-cloud/v1',
			'/bootstrap',
			array(
				'methods'             => 'GET',
				'permission_callback' => $can_view_dashboard,
				'callback'            => __NAMESPACE__ . '\get_bootstrap',
			)
		);
	}
);

/**
 * Returns the markup that boots the Site Kit dashboard.
 *
 * Runs the same hooks wp-admin runs on the Site Kit dashboard page, so Site Kit enqueues its own
 * scripts, styles and inline data. Then prints only Site Kit's assets and returns them.
 *
 * @return array|\WP_Error Bootstrap data.
 */
function get_bootstrap() {
	require_once ABSPATH . 'wp-admin/includes/admin.php';

	// Makes is_admin() true, which Site Kit checks before it registers its assets.
	set_current_screen( DASHBOARD_HOOK );

	// Site Kit adds its admin screens on admin_menu and enqueues the dashboard's assets on admin_enqueue_scripts.
	do_action( 'admin_menu', '' );
	do_action( 'admin_enqueue_scripts', DASHBOARD_HOOK );

	$is_site_kit = function ( $handle ) {
		return 0 === strpos( $handle, 'googlesitekit' );
	};

	$style_handles  = array_values( array_filter( wp_styles()->queue, $is_site_kit ) );
	$script_handles = array_values( array_filter( wp_scripts()->queue, $is_site_kit ) );

	// Site Kit attaches its inline data to its scripts just before they print. It hooks that onto
	// wp_print_scripts only when it knows the user at init, which isn't the case for REST requests,
	// so this runs Site Kit's callback directly.
	$run_before_print_callbacks = get_site_kit_assets_method( 'run_before_print_callbacks' );
	if ( ! $run_before_print_callbacks ) {
		return new \WP_Error( 'sk_cloud_no_assets', 'Could not find Site Kit\'s Assets instance.', array( 'status' => 500 ) );
	}
	$run_before_print_callbacks( wp_styles(), $style_handles );
	$run_before_print_callbacks( wp_scripts(), $script_handles );

	ob_start();
	wp_styles()->do_items( $style_handles );
	$styles = ob_get_clean();

	ob_start();
	wp_scripts()->do_items( $script_handles );
	$scripts = ob_get_clean();

	return array(
		'name'    => get_bloginfo( 'name' ),
		'homeURL' => home_url( '/' ),
		'restURL' => get_rest_url(),
		'styles'  => $styles,
		'scripts' => $scripts,
		'mountID' => 'js-googlesitekit-main-dashboard',
		'handles' => $script_handles,
	);
}

/**
 * Gets a private method of Site Kit's Assets instance as a callable.
 *
 * Site Kit keeps the instance private, so this finds it through the closure it hooks onto
 * admin_enqueue_scripts. Hackathon only: this depends on Site Kit internals.
 *
 * @param string $method Method name.
 * @return callable|null The method, or null when the instance isn't found.
 */
function get_site_kit_assets_method( $method ) {
	global $wp_filter;

	if ( empty( $wp_filter['admin_enqueue_scripts'] ) ) {
		return null;
	}

	foreach ( $wp_filter['admin_enqueue_scripts']->callbacks as $callbacks ) {
		foreach ( $callbacks as $callback ) {
			if ( ! $callback['function'] instanceof \Closure ) {
				continue;
			}

			$instance = ( new \ReflectionFunction( $callback['function'] ) )->getClosureThis();
			if ( $instance instanceof \Google\Site_Kit\Core\Assets\Assets ) {
				return \Closure::bind(
					function ( ...$args ) use ( $method ) {
						return $this->$method( ...$args );
					},
					$instance,
					get_class( $instance )
				);
			}
		}
	}

	return null;
}

/*
 * Settings › General field.
 */

add_action(
	'admin_init',
	function () {
		register_setting(
			'general',
			OPTION_CLOUD_URL,
			array(
				'type'              => 'string',
				'sanitize_callback' => 'esc_url_raw',
			)
		);

		add_settings_field(
			OPTION_CLOUD_URL,
			'Site Kit Cloud URL',
			__NAMESPACE__ . '\render_settings_field',
			'general'
		);
	}
);

/**
 * Renders the cloud URL field and the last registration result.
 */
function render_settings_field() {
	$status = get_option( OPTION_STATUS );

	if ( defined( 'SK_CLOUD_URL' ) ) {
		printf( '<code>%s</code><p class="description">Set by the SK_CLOUD_URL constant.</p>', esc_html( SK_CLOUD_URL ) );
	} else {
		printf(
			'<input name="%1$s" type="url" class="regular-text code" value="%2$s" placeholder="%3$s">',
			esc_attr( OPTION_CLOUD_URL ),
			esc_attr( get_option( OPTION_CLOUD_URL, '' ) ),
			esc_attr( DEFAULT_CLOUD_URL )
		);
	}

	if ( ! empty( $status['time'] ) ) {
		printf(
			'<p class="description">%s %s ago.</p>',
			esc_html( $status['error'] ? 'Could not connect: ' . $status['error'] : 'Connected' ),
			esc_html( human_time_diff( $status['time'] ) )
		);
	}
}
