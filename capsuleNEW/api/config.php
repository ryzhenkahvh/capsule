<?php
// CAPSULE private settings. Upload to /capsule-private/config.php (OUTSIDE the public site folder).
return [
    'env' => 'production',
    'site_url' => 'https://capsule.by',
    'db' => [
        'host' => 'localhost',
        'port' => 3306,
        'name' => 'capsule_db',
        'user' => 'capsule_user',
        'password' => 'aF6mM9fL3q',
    ],
    // Uploaded photos: outside the public folder, never served directly.
    'upload_dir' => __DIR__ . '/photos',
    'data_dir' => __DIR__ . '/data',
    'photo_retention_days' => 30,
    'mail_from' => 'CAPSULE <no-reply@capsule.by>',
    'dev_mail_file' => null,
    // AI vision & DeepSeek proxy
    'vision' => [
        'folder_id' => 'b1gdm75kftfg85ker98r',
        'api_key' => 'AQVNzTLOA-WacyDUNHqnUMpDwPkPFsnx0Jje2FUe',
        'model' => '',
    ],
    'deepseek' => [
        'url' => 'https://aeth.hvmforum.space/v1',
        'api_key' => 'sk-ahub-YzA7EKj94nJyWAFnnXnDwFGwmbqOvUjiQ0jjrQ577FM',
        'model' => 'deepseek-v4.1-flash-1017',
    ],
];
