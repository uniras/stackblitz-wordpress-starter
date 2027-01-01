<?php
// WordPress cannot reach wordpress.org from here, so do not let it check for
// updates and translations. Otherwise every check logs a warning.
$no_updates = fn() => (object) [
    'last_checked' => time(),
    'version_checked' => wp_get_wp_version(),
    'updates' => [],
    'response' => [],
    'no_update' => [],
    'checked' => [],
    'translations' => [],
];
add_filter('pre_site_transient_update_core', $no_updates);
add_filter('pre_site_transient_update_plugins', $no_updates);
add_filter('pre_site_transient_update_themes', $no_updates);
add_filter('translations_api', fn() => ['translations' => []]);

add_action('init', function () {
    foreach (['wp_version_check', 'wp_update_plugins', 'wp_update_themes'] as $check) {
        remove_action('init', $check);
        remove_action($check, $check);
    }
    remove_action('admin_init', '_maybe_update_core');
    remove_action('admin_init', '_maybe_update_plugins');
    remove_action('admin_init', '_maybe_update_themes');
    foreach (['plugins' => 'wp_update_plugins', 'themes' => 'wp_update_themes'] as $page => $check) {
        remove_action("load-$page.php", $check);
        remove_action('load-update.php', $check);
        remove_action('load-update-core.php', $check);
    }
}, 1);

// Its 14 MB worker is not installed (see setup.js). Images are resized by PHP.
add_filter('wp_client_side_media_processing_enabled', '__return_false');
