<?php
session_start();
error_reporting(0);
header('Content-Type: application/json');

$PTERO_URL = "https://console.frostixcloud.ru/api/application/";
$PTERO_KEY = "ptla_uILaotSkYpEdOocyAMebq05VpGDT7zJ9j5VOoHoR7Yl";
$OWNER_EMAIL = "admin@mail.ru"; 
$DEFAULT_NEST = 1; 
$DEFAULT_EGG = 4;

$DATA_DIR = __DIR__ . '/data/';
if (!file_exists($DATA_DIR)) mkdir($DATA_DIR, 0777, true);

function db_get($f) {
    global $DATA_DIR; 
    $p = $DATA_DIR . $f . '.json';
    if (!file_exists($p)) {
        return [];
    }
    $data = file_get_contents($p);
    if (empty($data)) {
        return [];
    }
    return json_decode($data, true) ?: [];
}

function db_save($f, $data) {
    global $DATA_DIR; 
    $p = $DATA_DIR . $f . '.json';
    return file_put_contents($p, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
}

function ptero_request($endpoint, $method = 'GET', $data = null) {
    global $PTERO_URL, $PTERO_KEY;
    
    $url = $PTERO_URL . $endpoint;
    $ch = curl_init($url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        "Authorization: Bearer $PTERO_KEY",
        "Accept: application/json",
        "Content-Type: application/json"
    ]);
    
    if ($method === 'POST') {
        curl_setopt($ch, CURLOPT_POST, true);
        if ($data) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
        }
    } elseif ($method !== 'GET') {
        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
        if ($data) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
        }
    }
    
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    
    if (curl_errno($ch)) {
        $error = curl_error($ch);
        curl_close($ch);
        return ['error' => "CURL Error: $error"];
    }
    
    curl_close($ch);
    
    $result = json_decode($response, true);
    
    if ($httpCode >= 400) {
        return ['error' => "HTTP $httpCode: " . ($result['errors'][0]['detail'] ?? 'Unknown error')];
    }
    
    return $result;
}

$action = $_GET['action'] ?? '';
$input = json_decode(file_get_contents('php://input'), true) ?: [];
$users = db_get('users');
$me = isset($_SESSION['user']) ? ($users[$_SESSION['user']] ?? null) : null;

$is_staff = ($me && in_array($me['role'] ?? 'user', ['owner', 'curator', 'support']));
$is_admin = ($me && in_array($me['role'] ?? 'user', ['owner', 'curator']));

if ($me && !empty($me['banned'])) { 
    session_destroy(); 
    die(json_encode(['error' => 'ACCOUNT_BANNED'])); 
}

switch ($action) {
    case 'get_me':
        if (!$me) {
            die(json_encode(['error' => 'auth']));
        }
        
        $me['email'] = $_SESSION['user']; 
        $me['is_staff'] = $is_staff;
        $me['is_admin'] = $is_admin;
        
        if (empty($me['ptero_id'])) {
            $res = ptero_request('users', 'POST', [
                "email" => $me['email'],
                "username" => $me['username'] ?? 'user' . time(),
                "first_name" => $me['username'] ?? 'User',
                "last_name" => "User",
                "password" => $me['password'] ?? 'password123'
            ]);
            
            if (isset($res['attributes']['id'])) {
                $me['ptero_id'] = $res['attributes']['id'];
                $users[$_SESSION['user']]['ptero_id'] = $me['ptero_id'];
                db_save('users', $users);
            }
        }
        
        echo json_encode($me); 
        break;

    case 'auth':
        $e = $input['email'] ?? '';
        $p = $input['password'] ?? '';
        $type = $input['type'] ?? 'login';
        
        if (empty($e) || empty($p)) {
            die(json_encode(['error' => 'Заполните все поля']));
        }
        
        if ($type == 'register') {
            if (isset($users[$e])) {
                die(json_encode(['error' => 'Email уже занят']));
            }
            
            $username = $input['username'] ?? substr($e, 0, strpos($e, '@'));
            
            $res = ptero_request('users', 'POST', [
                "email" => $e,
                "username" => $username,
                "first_name" => $username,
                "last_name" => "User",
                "password" => $p
            ]);
            
            if (isset($res['error'])) {
                die(json_encode(['error' => 'Ошибка Pterodactyl: ' . $res['error']]));
            }
            
            if (!isset($res['attributes']['id'])) {
                die(json_encode(['error' => 'Не удалось создать аккаунт в Pterodactyl']));
            }
            
            $role = ($e == $OWNER_EMAIL) ? 'owner' : 'user';
            $users[$e] = [
                'ptero_id' => $res['attributes']['id'],
                'username' => $username,
                'password' => $p,
                'balance' => 0,
                'role' => $role,
                'banned' => false,
                'referral_code' => substr(md5($e . time()), 0, 8),
                'referred_by' => $input['ref'] ?? null
            ];
            
            // Если есть реферер, начисляем ему бонус
            if (!empty($input['ref'])) {
                foreach ($users as &$u) {
                    if (isset($u['referral_code']) && $u['referral_code'] == $input['ref']) {
                        $u['balance'] += 50; // 50₽ бонус за реферала
                        break;
                    }
                }
            }
            
            db_save('users', $users);
            $_SESSION['user'] = $e;
            echo json_encode(['status' => 'ok', 'ptero_id' => $res['attributes']['id']]);
            
        } else {
            if (!isset($users[$e]) || $users[$e]['password'] != $p) {
                die(json_encode(['error' => 'Неверный email или пароль']));
            }
            
            $_SESSION['user'] = $e;
            echo json_encode(['status' => 'ok']);
        }
        break;

    case 'order':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $plans = db_get('plans');
        $nodes = db_get('nodes');
        
        $plan = null;
        foreach ($plans as $p) {
            if ($p['id'] == ($input['plan_id'] ?? '')) {
                $plan = $p;
                break;
            }
        }
        
        $node = null;
        foreach ($nodes as $n) {
            if ($n['id'] == ($input['node_id'] ?? '')) {
                $node = $n;
                break;
            }
        }
        
        if (!$plan) {
            die(json_encode(['error' => 'Тариф не найден']));
        }
        
        if (!$node) {
            die(json_encode(['error' => 'Локация не найдена']));
        }
        
        $total_price = floatval($input['total_price'] ?? 0);
        $months = intval($input['months'] ?? 1);
        $promo_code = $input['promo_code'] ?? '';
        
        // Применяем промокод если есть
        $discount = 0;
        $promo_used = null;
        
        if (!empty($promo_code)) {
            $promos = db_get('promos');
            foreach ($promos as &$promo) {
                if ($promo['code'] == $promo_code && $promo['active'] && 
                    (empty($promo['expires_at']) || $promo['expires_at'] > time()) &&
                    (empty($promo['starts_at']) || $promo['starts_at'] <= time()) &&
                    $promo['uses_remaining'] > 0) {
                    
                    if ($promo['type'] == 'percent') {
                        $discount = $total_price * ($promo['value'] / 100);
                    } elseif ($promo['type'] == 'fixed') {
                        $discount = $promo['value'];
                    } elseif ($promo['type'] == 'free') {
                        $discount = $total_price; // Бесплатно
                    }
                    
                    $discount = min($discount, $total_price);
                    $total_price -= $discount;
                    
                    // Уменьшаем количество использований
                    if ($promo['max_uses'] > 0) {
                        $promo['uses_remaining']--;
                    }
                    
                    // Записываем использование
                    $promo['used_by'][] = [
                        'user' => $_SESSION['user'],
                        'time' => time(),
                        'order_amount' => $total_price + $discount
                    ];
                    
                    $promo_used = $promo['code'];
                    db_save('promos', $promos);
                    break;
                }
            }
        }
        
        if ($me['balance'] < $total_price) {
            die(json_encode(['error' => 'Недостаточно баланса']));
        }
        
        // Проверяем акционный тариф
        $promo_plan = false;
        $promotions = db_get('promotions');
        foreach ($promotions as $promo) {
            if ($promo['plan_id'] == $plan['id'] && $promo['active'] && 
                (empty($promo['expires_at']) || $promo['expires_at'] > time())) {
                $promo_plan = true;
                // Для акционных тарифов применяется автоматическая скидка
                if (empty($discount) && !empty($promo_code)) {
                    // Если уже применен промокод, не применяем акционную скидку
                } elseif (empty($promo_code)) {
                    $discount = $total_price * ($promo['discount_percent'] / 100);
                    $total_price -= $discount;
                }
                break;
            }
        }
        
        $server_name = $input['server_name'] ?? 'Мой сервер';
        
        $payload = [
            "name" => $server_name,
            "user" => (int)$me['ptero_id'],
            "nest" => $DEFAULT_NEST,
            "egg" => $DEFAULT_EGG,
            "docker_image" => "ghcr.io/pterodactyl/yolks:java_17",
            "startup" => "java -Xms128M -Xmx{{SERVER_MEMORY}}M -jar {{SERVER_JARFILE}}",
            "environment" => [
                "SERVER_JARFILE" => "server.jar",
                "VANILLA_VERSION" => "latest",
                "BUILD_NUMBER" => "latest"
            ],
            "limits" => [
                "memory" => (int)$plan['ram'],
                "swap" => 0,
                "disk" => (int)($plan['disk'] ?? 5000),
                "io" => 500,
                "cpu" => (int)$plan['cpu']
            ],
            "feature_limits" => [
                "databases" => 0,
                "allocations" => 1,
                "backups" => 0
            ],
            "deploy" => [
                "locations" => [(int)$node['loc_id']],
                "dedicated_ip" => false,
                "port_range" => []
            ],
            "start_on_completion" => true,
            "external_id" => uniqid('srv_', true)
        ];
        
        $res = ptero_request('servers', 'POST', $payload);
        
        if (isset($res['error'])) {
            die(json_encode(['error' => $res['error']]));
        }
        
        if (!isset($res['attributes']['identifier'])) {
            die(json_encode(['error' => 'Не удалось создать сервер']));
        }
        
        $meta = db_get('meta');
        $server_id = $res['attributes']['identifier'];
        
        $meta[$server_id] = [
            'expires' => time() + ($months * 30 * 86400),
            'plan_id' => $plan['id'],
            'created_at' => time(),
            'node_id' => $node['id'],
            'server_name' => $server_name,
            'user_email' => $_SESSION['user'],
            'promo_used' => $promo_used,
            'discount_applied' => $discount,
            'original_price' => $total_price + $discount,
            'paid_price' => $total_price
        ];
        
        db_save('meta', $meta);
        
        $payments = db_get('payments');
        $payment_id = time() . rand(100, 999);
        
        $payments[] = [
            'id' => $payment_id,
            'user_email' => $_SESSION['user'],
            'username' => $me['username'] ?? 'Пользователь',
            'amount' => -$total_price,
            'type' => 'order',
            'description' => "Заказ сервера: {$server_name} (Тариф: {$plan['name']})" . 
                            ($discount > 0 ? " Скидка: {$discount}₽" : "") . 
                            ($promo_used ? " Промокод: {$promo_used}" : ""),
            'created_at' => time(),
            'status' => 'completed',
            'promo_code' => $promo_used
        ];
        
        db_save('payments', $payments);
        
        $users[$_SESSION['user']]['balance'] -= $total_price;
        db_save('users', $users);
        
        echo json_encode([
            'status' => 'ok', 
            'server_id' => $server_id,
            'discount_applied' => $discount,
            'promo_used' => $promo_used
        ]);
        break;

    case 'extend':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $server_id = $input['server_id'] ?? '';
        $months = intval($input['months'] ?? 1);
        $price = floatval($input['price'] ?? 0);
        $promo_code = $input['promo_code'] ?? '';
        
        if (empty($server_id)) {
            die(json_encode(['error' => 'Не указан ID сервера']));
        }
        
        // Применяем промокод если есть
        $discount = 0;
        $promo_used = null;
        
        if (!empty($promo_code)) {
            $promos = db_get('promos');
            foreach ($promos as &$promo) {
                if ($promo['code'] == $promo_code && $promo['active'] && 
                    (empty($promo['expires_at']) || $promo['expires_at'] > time()) &&
                    (empty($promo['starts_at']) || $promo['starts_at'] <= time()) &&
                    $promo['uses_remaining'] > 0) {
                    
                    if ($promo['type'] == 'percent') {
                        $discount = $price * ($promo['value'] / 100);
                    } elseif ($promo['type'] == 'fixed') {
                        $discount = $promo['value'];
                    } elseif ($promo['type'] == 'free') {
                        $discount = $price; // Бесплатно
                    }
                    
                    $discount = min($discount, $price);
                    $price -= $discount;
                    
                    if ($promo['max_uses'] > 0) {
                        $promo['uses_remaining']--;
                    }
                    
                    $promo['used_by'][] = [
                        'user' => $_SESSION['user'],
                        'time' => time(),
                        'order_amount' => $price + $discount
                    ];
                    
                    $promo_used = $promo['code'];
                    db_save('promos', $promos);
                    break;
                }
            }
        }
        
        if ($me['balance'] < $price) {
            die(json_encode(['error' => 'Недостаточно баланса']));
        }
        
        $meta = db_get('meta');
        
        if (!isset($meta[$server_id])) {
            die(json_encode(['error' => 'Сервер не найден']));
        }
        
        if ($meta[$server_id]['user_email'] != $_SESSION['user'] && !$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $base = ($meta[$server_id]['expires'] > time()) ? $meta[$server_id]['expires'] : time();
        $meta[$server_id]['expires'] = $base + ($months * 30 * 86400);
        
        db_save('meta', $meta);
        
        $payments = db_get('payments');
        $payment_id = time() . rand(100, 999);
        
        $payments[] = [
            'id' => $payment_id,
            'user_email' => $_SESSION['user'],
            'username' => $me['username'] ?? 'Пользователь',
            'amount' => -$price,
            'type' => 'extend',
            'description' => "Продление сервера: {$meta[$server_id]['server_name']} на {$months} мес." . 
                            ($discount > 0 ? " Скидка: {$discount}₽" : "") . 
                            ($promo_used ? " Промокод: {$promo_used}" : ""),
            'created_at' => time(),
            'status' => 'completed',
            'promo_code' => $promo_used
        ];
        
        db_save('payments', $payments);
        
        $users[$_SESSION['user']]['balance'] -= $price;
        db_save('users', $users);
        
        echo json_encode([
            'status' => 'ok',
            'discount_applied' => $discount,
            'promo_used' => $promo_used
        ]);
        break;

    case 'get_tickets':
        if (!$me) {
            die(json_encode([]));
        }
        
        $ts = db_get('tickets');
        if ($is_staff) {
            echo json_encode(array_values($ts));
        } else {
            $userTickets = array_filter($ts, function($t) use ($me) {
                return $t['user'] == $_SESSION['user'];
            });
            echo json_encode(array_values($userTickets));
        }
        break;

    case 'create_ticket':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $title = $input['title'] ?? '';
        if (empty($title)) {
            die(json_encode(['error' => 'Введите тему тикета']));
        }
        
        $ts = db_get('tickets');
        $id = time() . rand(100, 999);
        
        $ts[$id] = [
            'id' => (int)$id,
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'user' => $_SESSION['user'],
            'username' => $me['username'] ?? 'Пользователь',
            'status' => 'Open',
            'created_at' => time()
        ];
        
        db_save('tickets', $ts);
        echo json_encode(['status' => 'ok', 'id' => $id]);
        break;

    case 'close_ticket':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $tid = $input['tid'] ?? '';
        if (empty($tid)) {
            die(json_encode(['error' => 'Не указан ID тикета']));
        }
        
        $ts = db_get('tickets');
        
        if (!isset($ts[$tid])) {
            die(json_encode(['error' => 'Тикет не найден']));
        }
        
        if ($is_staff || $ts[$tid]['user'] == $_SESSION['user']) {
            $ts[$tid]['status'] = $ts[$tid]['status'] === 'Open' ? 'Closed' : 'Open';
            db_save('tickets', $ts);
            echo json_encode(['status' => 'ok', 'new_status' => $ts[$tid]['status']]);
        } else {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        break;

    case 'get_msgs':
        if (!$me) {
            die(json_encode([]));
        }
        
        $tid = $input['tid'] ?? '';
        if (empty($tid)) {
            die(json_encode([]));
        }
        
        $ts = db_get('tickets');
        if (!isset($ts[$tid])) {
            die(json_encode([]));
        }
        
        if (!$is_staff && $ts[$tid]['user'] != $_SESSION['user']) {
            die(json_encode([]));
        }
        
        $msgs = db_get('msgs_' . $tid);
        if (!is_array($msgs)) {
            $msgs = [];
        }
        echo json_encode($msgs);
        break;

    case 'send_msg':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $tid = $input['tid'] ?? '';
        $text = $input['text'] ?? '';
        
        if (empty($tid) || empty($text)) {
            die(json_encode(['error' => 'Неверные данные']));
        }
        
        $ts = db_get('tickets');
        if (!isset($ts[$tid])) {
            die(json_encode(['error' => 'Тикет не найден']));
        }
        
        if (!$is_staff && $ts[$tid]['user'] != $_SESSION['user']) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        if ($ts[$tid]['status'] === 'Closed' && !$is_staff) {
            die(json_encode(['error' => 'Тикет закрыт']));
        }
        
        $ms = db_get('msgs_' . $tid);
        if (!$ms || !is_array($ms)) {
            $ms = [];
        }
        
        $ms[] = [
            'user' => $me['username'] ?? 'Пользователь',
            'role' => $me['role'] ?? 'user',
            'text' => htmlspecialchars($text, ENT_QUOTES, 'UTF-8'),
            'time' => date('H:i'),
            'timestamp' => time()
        ];
        
        db_save('msgs_' . $tid, $ms);
        echo json_encode(['status' => 'ok']);
        break;

    case 'admin_data':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        echo json_encode([
            'users' => $users,
            'plans' => db_get('plans') ?: [],
            'nodes' => db_get('nodes') ?: [],
            'promos' => db_get('promos') ?: [],
            'promotions' => db_get('promotions') ?: []
        ]);
        break;

    case 'admin_update':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $plans = $input['plans'] ?? [];
        $nodes = $input['nodes'] ?? [];
        $promos = $input['promos'] ?? [];
        $promotions = $input['promotions'] ?? [];
        
        db_save('plans', $plans);
        db_save('nodes', $nodes);
        db_save('promos', $promos);
        db_save('promotions', $promotions);
        
        echo json_encode(['status' => 'ok']);
        break;

    case 'admin_edit_user':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $target = $input['email'] ?? '';
        $mode = $input['mode'] ?? '';
        $value = $input['val'] ?? '';
        
        if (empty($target) || !isset($users[$target])) {
            die(json_encode(['error' => 'Пользователь не найден']));
        }
        
        switch ($mode) {
            case 'balance':
                if (is_numeric($value)) {
                    $users[$target]['balance'] += floatval($value);
                    
                    $payments = db_get('payments');
                    $payment_id = time() . rand(100, 999);
                    
                    $payments[] = [
                        'id' => $payment_id,
                        'user_email' => $target,
                        'username' => $users[$target]['username'] ?? 'Пользователь',
                        'amount' => floatval($value),
                        'type' => 'manual',
                        'description' => "Изменение баланса администратором",
                        'created_at' => time(),
                        'status' => 'completed'
                    ];
                    
                    db_save('payments', $payments);
                }
                break;
                
            case 'role':
                if (in_array($value, ['user', 'support', 'curator', 'owner'])) {
                    $users[$target]['role'] = $value;
                }
                break;
                
            case 'ban':
                $users[$target]['banned'] = !($users[$target]['banned'] ?? false);
                break;
        }
        
        db_save('users', $users);
        echo json_encode(['status' => 'ok']);
        break;

    case 'get_shop_data':
        $plans = db_get('plans') ?: [];
        $nodes = db_get('nodes') ?: [];
        $promos = db_get('promos') ?: [];
        $promotions = db_get('promotions') ?: [];
        
        // Проверяем сроки действия промокодов
        $activePromos = [];
        $now = time();
        
        foreach ($promos as $promo) {
            if (!empty($promo['expires_at']) && $promo['expires_at'] < $now) {
                continue;
            }
            if (!empty($promo['starts_at']) && $promo['starts_at'] > $now) {
                continue;
            }
            if ($promo['active'] && $promo['uses_remaining'] > 0) {
                $activePromos[] = $promo;
            }
        }
        
        // Проверяем акционные тарифы
        $activePromotions = [];
        foreach ($promotions as $promo) {
            if ($promo['active'] && (empty($promo['expires_at']) || $promo['expires_at'] > $now)) {
                $activePromotions[] = $promo;
            }
        }
        
        echo json_encode([
            'plans' => $plans,
            'nodes' => $nodes,
            'promos' => $activePromos,
            'promotions' => $activePromotions
        ]);
        break;

    case 'get_meta':
        echo json_encode(db_get('meta') ?: []);
        break;

    case 'ptero':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $endpoint = $_GET['endpoint'] ?? '';
        
        if ($endpoint == 'servers') {
            $res = ptero_request('servers?per_page=100');
            
            if (isset($res['error'])) {
                echo json_encode(['error' => $res['error'], 'data' => []]);
                break;
            }
            
            if (!isset($res['data'])) {
                echo json_encode(['data' => []]);
                break;
            }
            
            $userServers = [];
            foreach ($res['data'] as $server) {
                if (isset($server['attributes']['user']) && $server['attributes']['user'] == $me['ptero_id']) {
                    $userServers[] = $server;
                }
            }
            
            $res['data'] = $userServers;
            echo json_encode($res);
        } else {
            $res = ptero_request($endpoint);
            echo json_encode($res);
        }
        break;

    case 'logout':
        session_destroy();
        echo json_encode(['status' => 'ok']);
        break;

    // ================== НОВОСТИ ==================
    case 'get_news':
        $news = db_get('news') ?: [];
        usort($news, function($a, $b) {
            if ($a['pinned'] && !$b['pinned']) return -1;
            if (!$a['pinned'] && $b['pinned']) return 1;
            return $b['created_at'] - $a['created_at'];
        });
        
        $view_id = $input['view_id'] ?? '';
        if ($view_id && !empty($news)) {
            foreach ($news as &$item) {
                if ($item['id'] == $view_id) {
                    $item['views'] = ($item['views'] ?? 0) + 1;
                    break;
                }
            }
            db_save('news', $news);
        }
        
        echo json_encode($news);
        break;
        
    case 'create_news':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $title = $input['title'] ?? '';
        $content = $input['content'] ?? '';
        
        if (empty($title) || empty($content)) {
            die(json_encode(['error' => 'Заполните все поля']));
        }
        
        $news = db_get('news');
        $id = time() . rand(100, 999);
        
        $news[] = [
            'id' => $id,
            'title' => htmlspecialchars($title, ENT_QUOTES, 'UTF-8'),
            'content' => htmlspecialchars($content, ENT_QUOTES, 'UTF-8'),
            'author' => $me['username'] ?? 'Администратор',
            'author_email' => $_SESSION['user'],
            'created_at' => time(),
            'views' => 0,
            'pinned' => boolval($input['pinned'] ?? false)
        ];
        
        db_save('news', $news);
        echo json_encode(['status' => 'ok', 'id' => $id]);
        break;
        
    case 'delete_news':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $id = $input['id'] ?? '';
        if (empty($id)) {
            die(json_encode(['error' => 'Не указан ID новости']));
        }
        
        $news = db_get('news');
        $newNews = array_filter($news, function($item) use ($id) {
            return $item['id'] != $id;
        });
        
        db_save('news', array_values($newNews));
        echo json_encode(['status' => 'ok']);
        break;
        
    case 'pin_news':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $id = $input['id'] ?? '';
        if (empty($id)) {
            die(json_encode(['error' => 'Не указан ID новости']));
        }
        
        $news = db_get('news');
        foreach ($news as &$item) {
            if ($item['id'] == $id) {
                $item['pinned'] = true;
            } elseif (isset($input['unpin_all'])) {
                $item['pinned'] = false;
            }
        }
        
        db_save('news', $news);
        echo json_encode(['status' => 'ok']);
        break;

    // ================== БИЛЛИНГ ==================
    case 'get_payments':
        if (!$me) {
            die(json_encode([]));
        }
        
        $payments = db_get('payments') ?: [];
        $userPayments = array_filter($payments, function($p) use ($me) {
            return $p['user_email'] == $_SESSION['user'];
        });
        
        usort($userPayments, function($a, $b) {
            return $b['created_at'] - $a['created_at'];
        });
        
        $result = [
            'payments' => array_values($userPayments),
            'current_balance' => $me['balance']
        ];
        
        echo json_encode($result);
        break;
        
    case 'add_payment':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $amount = floatval($input['amount'] ?? 0);
        $type = $input['type'] ?? 'manual';
        $description = $input['description'] ?? '';
        
        if ($amount == 0) {
            die(json_encode(['error' => 'Сумма не может быть нулевой']));
        }
        
        if ($type == 'admin_add' && $is_admin) {
            $target_email = $input['target_email'] ?? $_SESSION['user'];
            
            if (!isset($users[$target_email])) {
                die(json_encode(['error' => 'Пользователь не найден']));
            }
            
            $users[$target_email]['balance'] += $amount;
            db_save('users', $users);
            
            $description = "Пополнение баланса администратором";
            $type = 'manual';
            $email_to_use = $target_email;
            $username_to_use = $users[$target_email]['username'] ?? 'Пользователь';
        } else {
            $users[$_SESSION['user']]['balance'] += $amount;
            db_save('users', $users);
            $email_to_use = $_SESSION['user'];
            $username_to_use = $me['username'] ?? 'Пользователь';
        }
        
        $payments = db_get('payments');
        $id = time() . rand(100, 999);
        
        $payments[] = [
            'id' => $id,
            'user_email' => $email_to_use,
            'username' => $username_to_use,
            'amount' => $amount,
            'type' => $type,
            'description' => htmlspecialchars($description, ENT_QUOTES, 'UTF-8'),
            'created_at' => time(),
            'status' => 'completed'
        ];
        
        db_save('payments', $payments);
        echo json_encode(['status' => 'ok', 'new_balance' => $users[$_SESSION['user']]['balance']]);
        break;

    // ================== ОТЗЫВЫ ==================
    case 'get_reviews':
        $reviews = db_get('reviews') ?: [];
        
        foreach ($reviews as &$review) {
            $review['username'] = $users[$review['user_email']]['username'] ?? 'Аноним';
            $review['user_role'] = $users[$review['user_email']]['role'] ?? 'user';
        }
        
        usort($reviews, function($a, $b) {
            $roleA = in_array($a['user_role'] ?? 'user', ['owner', 'curator', 'support']) ? 1 : 0;
            $roleB = in_array($b['user_role'] ?? 'user', ['owner', 'curator', 'support']) ? 1 : 0;
            if ($roleA != $roleB) return $roleB - $roleA;
            
            if ($a['rating'] != $b['rating']) return $b['rating'] - $a['rating'];
            
            return $b['created_at'] - $a['created_at'];
        });
        
        $stats = [
            'total' => count($reviews),
            'average_rating' => 0,
            'ratings' => [0, 0, 0, 0, 0, 0]
        ];
        
        if (count($reviews) > 0) {
            $totalRating = 0;
            foreach ($reviews as $review) {
                $rating = intval($review['rating']);
                $totalRating += $rating;
                if ($rating >= 0 && $rating <= 5) {
                    $stats['ratings'][$rating]++;
                }
            }
            $stats['average_rating'] = round($totalRating / count($reviews), 1);
        }
        
        echo json_encode([
            'reviews' => array_values($reviews),
            'stats' => $stats
        ]);
        break;
        
    case 'create_review':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $reviews = db_get('reviews');
        foreach ($reviews as $review) {
            if ($review['user_email'] == $_SESSION['user']) {
                die(json_encode(['error' => 'Вы уже оставляли отзыв']));
            }
        }
        
        $rating = intval($input['rating'] ?? 0);
        $text = $input['text'] ?? '';
        
        if ($rating < 1 || $rating > 5) {
            die(json_encode(['error' => 'Оцените от 1 до 5 звезд']));
        }
        
        if (empty($text)) {
            die(json_encode(['error' => 'Напишите текст отзыва']));
        }
        
        if (strlen($text) < 10) {
            die(json_encode(['error' => 'Отзыв должен содержать минимум 10 символов']));
        }
        
        $id = time() . rand(100, 999);
        $reviews[] = [
            'id' => $id,
            'user_email' => $_SESSION['user'],
            'username' => $me['username'] ?? 'Пользователь',
            'rating' => $rating,
            'text' => htmlspecialchars($text, ENT_QUOTES, 'UTF-8'),
            'created_at' => time(),
            'verified' => false,
            'helpful' => 0,
            'reported' => false
        ];
        
        db_save('reviews', $reviews);
        echo json_encode(['status' => 'ok', 'id' => $id]);
        break;
        
    case 'delete_review':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $id = $input['id'] ?? '';
        if (empty($id)) {
            die(json_encode(['error' => 'Не указан ID отзыва']));
        }
        
        $reviews = db_get('reviews');
        $newReviews = array_filter($reviews, function($item) use ($id) {
            return $item['id'] != $id;
        });
        
        db_save('reviews', array_values($newReviews));
        echo json_encode(['status' => 'ok']);
        break;
        
    case 'verify_review':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $id = $input['id'] ?? '';
        if (empty($id)) {
            die(json_encode(['error' => 'Не указан ID отзыва']));
        }
        
        $reviews = db_get('reviews');
        foreach ($reviews as &$review) {
            if ($review['id'] == $id) {
                $review['verified'] = !$review['verified'];
                break;
            }
        }
        
        db_save('reviews', $reviews);
        echo json_encode(['status' => 'ok']);
        break;
        
    case 'rate_helpful':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $id = $input['id'] ?? '';
        if (empty($id)) {
            die(json_encode(['error' => 'Не указан ID отзыва']));
        }
        
        $reviews = db_get('reviews');
        $found = false;
        
        foreach ($reviews as &$review) {
            if ($review['id'] == $id) {
                $voted_users = $review['voted_users'] ?? [];
                if (in_array($_SESSION['user'], $voted_users)) {
                    die(json_encode(['error' => 'Вы уже оценили этот отзыв']));
                }
                
                $review['helpful'] = ($review['helpful'] ?? 0) + 1;
                $review['voted_users'][] = $_SESSION['user'];
                $found = true;
                break;
            }
        }
        
        if ($found) {
            db_save('reviews', $reviews);
            echo json_encode(['status' => 'ok', 'new_count' => $review['helpful']]);
        } else {
            die(json_encode(['error' => 'Отзыв не найден']));
        }
        break;

    // ================== РЕФЕРАЛЬНАЯ СИСТЕМА ==================
    case 'get_referral_info':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $referrals = [];
        $total_earned = 0;
        
        // Находим всех рефералов пользователя
        foreach ($users as $email => $u) {
            if (isset($u['referred_by']) && $u['referred_by'] == $me['referral_code']) {
                $referrals[] = [
                    'email' => $email,
                    'username' => $u['username'] ?? 'Пользователь',
                    'joined_at' => $u['created_at'] ?? time(),
                    'balance' => $u['balance'] ?? 0
                ];
                $total_earned += 50; // 50₽ за каждого реферала
            }
        }
        
        echo json_encode([
            'referral_code' => $me['referral_code'] ?? '',
            'referral_link' => 'https://' . $_SERVER['HTTP_HOST'] . '/?ref=' . ($me['referral_code'] ?? ''),
            'referrals' => $referrals,
            'total_referrals' => count($referrals),
            'total_earned' => $total_earned,
            'bonus_per_referral' => 50
        ]);
        break;

    // ================== ПРОМОКОДЫ - НОВЫЕ МЕТОДЫ ==================
    case 'get_promocodes':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $promos = db_get('promos') ?: [];
        $now = time();
        
        // Активные промокоды пользователя
        $activePromos = [];
        $userPromos = db_get('user_promos_' . $_SESSION['user']) ?: [];
        
        foreach ($userPromos as $userPromo) {
            foreach ($promos as $promo) {
                if ($promo['id'] == $userPromo['promo_id'] && 
                    (empty($promo['expires_at']) || $promo['expires_at'] > $now) &&
                    $promo['active']) {
                    $activePromos[] = [
                        'code' => $promo['code'],
                        'name' => $promo['name'] ?? $promo['code'],
                        'description' => $promo['description'] ?? '',
                        'type' => $promo['type'],
                        'value' => $promo['value'],
                        'days' => $promo['days'] ?? 0,
                        'used_at' => $userPromo['used_at'],
                        'expires_at' => $promo['expires_at'] ?? null,
                        'plan_name' => $this->getPlanNameById($promo['applicable_plans'][0] ?? null)
                    ];
                    break;
                }
            }
        }
        
        // Доступные промокоды
        $availablePromos = [];
        foreach ($promos as $promo) {
            if ($promo['active'] && 
                (empty($promo['expires_at']) || $promo['expires_at'] > $now) &&
                (empty($promo['starts_at']) || $promo['starts_at'] <= $now) &&
                $promo['uses_remaining'] > 0) {
                
                // Проверяем, не использовал ли уже пользователь этот промокод
                $alreadyUsed = false;
                foreach ($userPromos as $userPromo) {
                    if ($userPromo['promo_id'] == $promo['id']) {
                        $alreadyUsed = true;
                        break;
                    }
                }
                
                if (!$alreadyUsed) {
                    $availablePromos[] = [
                        'code' => $promo['code'],
                        'name' => $promo['name'] ?? $promo['code'],
                        'description' => $promo['description'] ?? '',
                        'type' => $promo['type'],
                        'value' => $promo['value'],
                        'days' => $promo['days'] ?? 0,
                        'uses_left' => $promo['uses_remaining'],
                        'max_uses' => $promo['max_uses'],
                        'expires_at' => $promo['expires_at'] ?? null,
                        'plan_name' => $this->getPlanNameById($promo['applicable_plans'][0] ?? null)
                    ];
                }
            }
        }
        
        echo json_encode([
            'active' => $activePromos,
            'available' => $availablePromos
        ]);
        break;
        
    case 'activate_promo':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $code = $input['code'] ?? '';
        if (empty($code)) {
            die(json_encode(['error' => 'Введите промокод']));
        }
        
        $promos = db_get('promos');
        $now = time();
        $promoFound = null;
        
        foreach ($promos as &$promo) {
            if ($promo['code'] == $code && $promo['active']) {
                // Проверяем сроки
                if (!empty($promo['expires_at']) && $promo['expires_at'] < $now) {
                    die(json_encode(['error' => 'Промокод истек']));
                }
                
                if (!empty($promo['starts_at']) && $promo['starts_at'] > $now) {
                    die(json_encode(['error' => 'Промокод еще не начал действовать']));
                }
                
                // Проверяем лимит использований
                if ($promo['uses_remaining'] <= 0 && $promo['max_uses'] > 0) {
                    die(json_encode(['error' => 'Промокод уже использован максимальное количество раз']));
                }
                
                // Проверяем, использовал ли уже пользователь этот промокод
                $userPromos = db_get('user_promos_' . $_SESSION['user']) ?: [];
                foreach ($userPromos as $userPromo) {
                    if ($userPromo['promo_id'] == $promo['id']) {
                        die(json_encode(['error' => 'Вы уже активировали этот промокод']));
                    }
                }
                
                $promoFound = $promo;
                break;
            }
        }
        
        if (!$promoFound) {
            die(json_encode(['error' => 'Промокод не найден или неактивен']));
        }
        
        // Активируем промокод для пользователя
        $userPromos = db_get('user_promos_' . $_SESSION['user']) ?: [];
        $userPromos[] = [
            'promo_id' => $promoFound['id'],
            'activated_at' => time(),
            'code' => $promoFound['code']
        ];
        db_save('user_promos_' . $_SESSION['user'], $userPromos);
        
        // Уменьшаем количество использований
        if ($promoFound['max_uses'] > 0) {
            $promoFound['uses_remaining']--;
        }
        
        // Обновляем промокоды
        $promos = db_get('promos');
        foreach ($promos as &$promo) {
            if ($promo['id'] == $promoFound['id']) {
                $promo['uses_remaining'] = $promoFound['uses_remaining'];
                break;
            }
        }
        db_save('promos', $promos);
        
        echo json_encode([
            'status' => 'ok',
            'message' => 'Промокод успешно активирован',
            'promo' => [
                'code' => $promoFound['code'],
                'name' => $promoFound['name'] ?? $promoFound['code'],
                'type' => $promoFound['type'],
                'value' => $promoFound['value'],
                'days' => $promoFound['days'] ?? 0
            ]
        ]);
        break;
        
    case 'apply_promo':
        if (!$me) {
            die(json_encode(['error' => 'Не авторизован']));
        }
        
        $code = $input['code'] ?? '';
        $plan_id = $input['plan_id'] ?? null;
        $months = $input['months'] ?? 1;
        
        if (empty($code)) {
            die(json_encode(['error' => 'Введите промокод']));
        }
        
        $promos = db_get('promos');
        $now = time();
        $promoFound = null;
        
        foreach ($promos as $promo) {
            if ($promo['code'] == $code && $promo['active']) {
                // Проверяем сроки
                if (!empty($promo['expires_at']) && $promo['expires_at'] < $now) {
                    die(json_encode(['error' => 'Промокод истек']));
                }
                
                if (!empty($promo['starts_at']) && $promo['starts_at'] > $now) {
                    die(json_encode(['error' => 'Промокод еще не начал действовать']));
                }
                
                // Проверяем лимит использований
                if ($promo['uses_remaining'] <= 0 && $promo['max_uses'] > 0) {
                    die(json_encode(['error' => 'Промокод уже использован максимальное количество раз']));
                }
                
                // Проверяем, предназначен ли промокод для конкретного плана
                if ($plan_id && !empty($promo['applicable_plans'])) {
                    if (!in_array($plan_id, $promo['applicable_plans'])) {
                        die(json_encode(['error' => 'Промокод не действует для выбранного тарифа']));
                    }
                }
                
                $promoFound = $promo;
                break;
            }
        }
        
        if (!$promoFound) {
            die(json_encode(['error' => 'Промокод не найден или неактивен']));
        }
        
        echo json_encode([
            'status' => 'ok',
            'promo' => [
                'code' => $promoFound['code'],
                'name' => $promoFound['name'] ?? $promoFound['code'],
                'type' => $promoFound['type'],
                'value' => $promoFound['value'],
                'days' => $promoFound['days'] ?? 0,
                'expires_at' => $promoFound['expires_at'] ?? null,
                'plan_name' => $this->getPlanNameById($promoFound['applicable_plans'][0] ?? null)
            ]
        ]);
        break;
        
    case 'create_promo':
        if (!$is_admin) {
            die(json_encode(['error' => 'Доступ запрещен']));
        }
        
        $code = $input['code'] ?? '';
        $name = $input['name'] ?? '';
        $type = $input['type'] ?? 'percent';
        $value = $input['value'] ?? 0;
        $days = $input['days'] ?? 0;
        $plan_id = $input['plan_id'] ?? null;
        $max_uses = intval($input['max_uses'] ?? 0);
        $expires_at = $input['expires_at'] ?? null;
        $description = $input['description'] ?? '';
        
        if (empty($code) || empty($name)) {
            die(json_encode(['error' => 'Заполните код и название промокода']));
        }
        
        if (empty($value) && $type != 'free') {
            die(json_encode(['error' => 'Укажите значение промокода']));
        }
        
        $promos = db_get('promos');
        
        // Проверяем, нет ли уже промокода с таким кодом
        foreach ($promos as $promo) {
            if ($promo['code'] == $code) {
                die(json_encode(['error' => 'Промокод с таким кодом уже существует']));
            }
        }
        
        $applicable_plans = [];
        if ($plan_id) {
            $applicable_plans = [$plan_id];
        }
        
        $id = time() . rand(100, 999);
        $newPromo = [
            'id' => $id,
            'code' => $code,
            'name' => $name,
            'description' => $description,
            'type' => $type,
            'value' => $value,
            'days' => $days,
            'applicable_plans' => $applicable_plans,
            'max_uses' => $max_uses,
            'uses_remaining' => $max_uses,
            'used_by' => [],
            'active' => true,
            'starts_at' => time(),
            'expires_at' => $expires_at,
            'created_at' => time(),
            'created_by' => $_SESSION['user']
        ];
        
        $promos[] = $newPromo;
        db_save('promos', $promos);
        
        echo json_encode([
            'status' => 'ok',
            'id' => $id,
            'message' => 'Промокод успешно создан'
        ]);
        break;

    default:
        echo json_encode(['error' => 'Неизвестное действие']);
        break;
}

// Вспомогательная функция для получения названия тарифа по ID
function getPlanNameById($plan_id) {
    if (!$plan_id) return null;
    
    $plans = db_get('plans');
    foreach ($plans as $plan) {
        if ($plan['id'] == $plan_id) {
            return $plan['name'];
        }
    }
    return null;
}