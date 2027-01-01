<?php
// server.js passes the real address of the preview in these headers.
$host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? 'localhost';
$proto = $_SERVER['HTTP_X_FORWARDED_PROTO'] ?? 'http';
$_SERVER['HTTP_HOST'] = $host;
$_SERVER['HTTPS'] = $proto === 'https' ? 'on' : '';
define('WP_HOME', "$proto://$host");
define('WP_SITEURL', WP_HOME);

// The SQLite drop-in ignores the connection settings.
define('DB_NAME', 'wordpress');
define('DB_USER', '');
define('DB_PASSWORD', '');
define('DB_HOST', '');
define('DB_CHARSET', 'utf8mb4');
define('DB_COLLATE', '');
$table_prefix = 'wp_';

// Development only. Never use fixed keys in production.
foreach (['AUTH', 'SECURE_AUTH', 'LOGGED_IN', 'NONCE'] as $name) {
    define("{$name}_KEY", "development-only-$name-key");
    define("{$name}_SALT", "development-only-$name-salt");
}

define('WP_DEBUG', true);
define('WP_DEBUG_DISPLAY', false);
define('WP_HTTP_BLOCK_EXTERNAL', true);
define('DISABLE_WP_CRON', true);
define('AUTOMATIC_UPDATER_DISABLED', true);

if (!defined('ABSPATH')) {
    define('ABSPATH', __DIR__ . '/');
}
require_once ABSPATH . 'wp-settings.php';
