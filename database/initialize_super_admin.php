<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "This initializer can only be run from the command line.\n");
    exit(1);
}

$email = strtolower(trim((string) (getenv('PTRP_INITIAL_ADMIN_EMAIL') ?: 'ptrpresidenteachers100@gmail.com')));
$password = (string) getenv('PTRP_INITIAL_ADMIN_PASSWORD');
$updatePassword = getenv('PTRP_UPDATE_ADMIN_PASSWORD') === '1';
putenv('PTRP_INITIAL_ADMIN_PASSWORD');
putenv('PTRP_UPDATE_ADMIN_PASSWORD');
$name = trim((string) getenv('PTRP_INITIAL_ADMIN_NAME'));

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "Set PTRP_INITIAL_ADMIN_EMAIL to a valid email address.\n");
    exit(1);
}
if ($name === '') {
    $name = 'PTRP Super Administrator';
}

$configPath = dirname(__DIR__) . '/config.php';
if (!is_file($configPath)) {
    $configPath = dirname(__DIR__) . '/config.php.example';
}
if (!is_file($configPath)) {
    fwrite(STDERR, "Database configuration is missing; create config.php from config.php.example.\n");
    exit(1);
}

try {
    $settings = require $configPath;
    $host = trim((string) ($settings['db_host'] ?? ''));
    $database = trim((string) ($settings['db_name'] ?? ''));
    $username = trim((string) ($settings['db_user'] ?? ''));
    $dbPassword = (string) ($settings['db_password'] ?? '');
    if ($host === '' || $database === '' || $username === '') {
        throw new RuntimeException('Database configuration is incomplete: DB_HOST, DB_NAME, and DB_USER are required.');
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $host,
        (int) ($settings['db_port'] ?? 3306),
        $database
    );
    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 5,
    ];
    if (!empty($settings['db_ssl_ca'])) {
        if (!is_file($settings['db_ssl_ca'])) {
            throw new RuntimeException('The configured MySQL TLS CA file does not exist.');
        }
        $options[PDO::MYSQL_ATTR_SSL_CA] = $settings['db_ssl_ca'];
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
    }

    $pdo = new PDO($dsn, $username, $dbPassword, $options);
    $roleColumn = $pdo->query("SHOW COLUMNS FROM users LIKE 'role'")->fetch();
    if (!$roleColumn || !str_contains(strtolower((string) $roleColumn['Type']), "'super_admin'")) {
        throw new RuntimeException('The users.role column is missing super_admin. Apply database/migrations/20261130_super_admin_role.sql first.');
    }

    $pdo->beginTransaction();
    $lookup = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1 FOR UPDATE');
    $lookup->execute([$email]);
    $existingId = $lookup->fetchColumn();

    if ($existingId !== false) {
        if ($updatePassword && $password !== '') {
            if (strlen($password) < 8) {
                throw new RuntimeException('Password must be at least 8 characters long.');
            }
            $passwordHash = password_hash($password, PASSWORD_DEFAULT);
            if ($passwordHash === false) {
                throw new RuntimeException('PHP could not hash the administrator password.');
            }
            unset($password);
            $update = $pdo->prepare("UPDATE users SET name = ?, passwordHash = ?, role = 'super_admin', account_type = 'admin', account_status = 'active', loginMethod = 'local' WHERE id = ?");
            $update->execute([$name, $passwordHash, (int) $existingId]);
            $pdo->commit();
            fwrite(STDOUT, "Existing account promoted to active super administrator and password hash updated securely.\n");
        } else {
            unset($password);
            $update = $pdo->prepare("UPDATE users SET role = 'super_admin', account_type = 'admin', account_status = 'active', loginMethod = 'local' WHERE id = ?");
            $update->execute([(int) $existingId]);
            $pdo->commit();
            fwrite(STDOUT, "Existing account promoted to active super administrator; its password was not changed.\n");
        }
        exit(0);
    }

    if ($password === '') {
        throw new RuntimeException('Set PTRP_INITIAL_ADMIN_PASSWORD to create a new account; the value is never stored in this script.');
    }
    if (strlen($password) < 8) {
        throw new RuntimeException('Initial administrator password must be at least 8 characters long.');
    }
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    if ($passwordHash === false) {
        throw new RuntimeException('PHP could not hash the initial administrator password.');
    }
    unset($password);

    $insert = $pdo->prepare(
        "INSERT INTO users (name, email, passwordHash, role, account_type, account_status, loginMethod)
         VALUES (?, ?, ?, 'super_admin', 'admin', 'active', 'local')"
    );
    $insert->execute([$name, $email, $passwordHash]);
    $pdo->commit();
    fwrite(STDOUT, "Created an active super-administrator account. The password was not displayed.\n");
} catch (Throwable $error) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, 'Super-administrator initialization failed: ' . $error->getMessage() . "\n");
    exit(1);
}
