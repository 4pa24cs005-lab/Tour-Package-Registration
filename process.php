<?php
/**
 * Tour Package Registration — server side processor
 *
 * Validates and sanitises the submitted form, stores the registration in
 * data/registrations.json and returns a formatted, styled HTML receipt.
 * AJAX requests receive JSON; plain form posts receive a full HTML page.
 */

declare(strict_types=1);

/* ------------------------------------------------------------------ */
/* Catalogue (single source of truth for prices)                       */
/* ------------------------------------------------------------------ */
$packages = [
    'himalaya' => ['name' => 'Himalayan Escape', 'price' => 14999, 'duration' => '6 days', 'place' => 'Shimla & Manali', 'emoji' => '🏔️'],
    'beach'    => ['name' => 'Coastal Bliss',    'price' => 11999, 'duration' => '4 days', 'place' => 'Goa & Gokarna',  'emoji' => '🌴'],
    'heritage' => ['name' => 'Heritage Trail',   'price' => 13499, 'duration' => '5 days', 'place' => 'Jaipur & Udaipur','emoji' => '🏛️'],
    'safari'   => ['name' => 'Wildlife Safari',  'price' => 18999, 'duration' => '7 days', 'place' => 'Ranthambore & Jim Corbett', 'emoji' => '🦁'],
];

$rooms = [
    'shared'  => ['label' => 'Twin sharing',  'extra' => 0],
    'private' => ['label' => 'Private room',  'extra' => 2500],
    'suite'   => ['label' => 'Suite upgrade', 'extra' => 5000],
];

$meals = [
    'standard'   => 'Standard (veg & non-veg)',
    'vegetarian' => 'Vegetarian',
    'vegan'      => 'Vegan',
    'jain'       => 'Jain',
];

$genders = ['Prefer not to say', 'Female', 'Male', 'Other'];
$taxRate = 0.05;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function post(string $key): string
{
    return isset($_POST[$key]) && is_scalar($_POST[$key]) ? trim((string) $_POST[$key]) : '';
}

function esc(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function money(float $amount): string
{
    return '₹' . number_format($amount, 0, '.', ',');
}

/** Character count that also works when the mbstring extension is absent. */
function strLength(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
}

function validDate(string $value): ?DateTimeImmutable
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
        return null;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone('Asia/Kolkata'));
    return ($date && $date->format('Y-m-d') === $value) ? $date : null;
}

function isAjax(): bool
{
    $header = $_SERVER['HTTP_X_REQUESTED_WITH'] ?? '';
    return strtolower((string) $header) === 'xmlhttprequest' || post('ajax') === '1';
}

function sendJson(array $payload): void
{
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function pageShell(string $title, string $body): string
{
    return '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
        . '<title>' . esc($title) . '</title>'
        . '<link rel="stylesheet" href="css/style.css"></head>'
        . '<body><main class="registration wrap"><div class="form-shell">' . $body
        . '</div></main></body></html>';
}

/* Only POST requests are allowed. */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: index.html');
    exit;
}

/* ------------------------------------------------------------------ */
/* Collect + validate                                                  */
/* ------------------------------------------------------------------ */
$fullname  = post('fullname');
$email     = post('email');
$phoneRaw  = post('phone');
$dobRaw    = post('dob');
$genderRaw = post('gender');
$address   = post('address');
$packageKey = post('package');
$departureRaw = post('departure');
$travelersRaw = post('travelers');
$roomKey   = post('room');
$mealKey   = post('meals');
$notes     = post('notes');
$emergency = post('emergency');
$terms     = post('terms');

$phone = preg_replace('/[\s\-()]/', '', $phoneRaw) ?? '';
if (strpos($phone, '+91') === 0) {
    $phone = substr($phone, 3);
} elseif (strlen($phone) === 12 && strpos($phone, '91') === 0) {
    $phone = substr($phone, 2);
} elseif (strlen($phone) === 11 && strpos($phone, '0') === 0) {
    $phone = substr($phone, 1);
}

$errors = [];
$today = new DateTimeImmutable('today', new DateTimeZone('Asia/Kolkata'));

if (strLength($fullname) < 2 || !preg_match('/^[\p{L} .\'-]+$/u', $fullname)) {
    $errors['fullname'] = 'Enter your full name (at least 2 characters).';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $errors['email'] = 'Enter a valid email address.';
}
if (!preg_match('/^[6-9]\d{9}$/', $phone)) {
    $errors['phone'] = 'Enter a valid 10-digit Indian mobile number.';
}

$dob = validDate($dobRaw);
$age = null;
if (!$dob) {
    $errors['dob'] = 'Select a valid date of birth.';
} elseif ($dob > $today) {
    $errors['dob'] = 'Date of birth cannot be in the future.';
} else {
    $age = (int) $dob->diff($today)->y;
    if ($age < 5 || $age > 100) {
        $errors['dob'] = 'Age must be between 5 and 100 years.';
    }
}

if (!array_key_exists($packageKey, $packages)) {
    $errors['package'] = 'Please choose a tour package.';
}

$departure = validDate($departureRaw);
if (!$departure) {
    $errors['departure'] = 'Select a valid departure date.';
} elseif ($departure < $today) {
    $errors['departure'] = 'Departure must be today or a future date.';
}

$travelers = filter_var($travelersRaw, FILTER_VALIDATE_INT);
if ($travelers === false || $travelers < 1 || $travelers > 10) {
    $errors['travelers'] = 'Choose between 1 and 10 travellers.';
    $travelers = 1;
}

if (strLength($emergency) < 3) {
    $errors['emergency'] = 'Enter an emergency contact name and number.';
}
if ($terms !== '1' && strtolower($terms) !== 'on') {
    $errors['terms'] = 'Please accept the terms to continue.';
}

if (!array_key_exists($roomKey, $rooms)) {
    $roomKey = 'shared';
}
if (!array_key_exists($mealKey, $meals)) {
    $mealKey = 'standard';
}
$gender = in_array($genderRaw, $genders, true) ? $genderRaw : 'Prefer not to say';

if ($errors) {
    if (isAjax()) {
        sendJson(['success' => false, 'message' => 'Please check the highlighted fields.', 'errors' => $errors]);
    }
    $list = '<ul class="summary-perks" style="color:#c6392d">';
    foreach ($errors as $message) {
        $list .= '<li>' . esc($message) . '</li>';
    }
    $list .= '</ul><p><a class="btn btn-ghost" href="index.html">Back to registration</a></p>';
    echo pageShell('Registration error', '<h2>Please check your details</h2>' . $list);
    exit;
}

/* ------------------------------------------------------------------ */
/* Build the registration record                                       */
/* ------------------------------------------------------------------ */
$package = $packages[$packageKey];
$room    = $rooms[$roomKey];
$baseCost  = (float) $package['price'] * $travelers;
$roomCost  = (float) $room['extra'] * $travelers;
$subtotal  = $baseCost + $roomCost;
$tax       = round($subtotal * $taxRate, 2);
$total     = $subtotal + $tax;

$registrationId = 'TPR-' . $today->format('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
$generatedAt    = (new DateTimeImmutable('now', new DateTimeZone('Asia/Kolkata')))->format('d M Y, h:i A');

$record = [
    'id'           => $registrationId,
    'fullname'     => $fullname,
    'email'        => $email,
    'phone'        => $phone,
    'dob'          => $dobRaw,
    'gender'       => $gender,
    'address'      => $address,
    'package'      => $packageKey,
    'package_name' => strip_tags($package['name']),
    'departure'    => $departureRaw,
    'travelers'    => $travelers,
    'room'         => $roomKey,
    'meals'        => $mealKey,
    'notes'        => $notes,
    'emergency'    => $emergency,
    'total'        => $total,
    'created_at'   => $generatedAt,
];

/* Persist locally (best effort — never blocks a successful registration). */
$dataDir = __DIR__ . '/data';
$dataFile = $dataDir . '/registrations.json';
if (!is_dir($dataDir)) {
    @mkdir($dataDir, 0755, true);
}
if (is_dir($dataDir)) {
    $existing = file_exists($dataFile) ? json_decode((string) file_get_contents($dataFile), true) : [];
    if (!is_array($existing)) {
        $existing = [];
    }
    $existing[] = $record;
    @file_put_contents(
        $dataFile,
        json_encode($existing, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        LOCK_EX
    );
}

/* ------------------------------------------------------------------ */
/* Styled receipt                                                      */
/* ------------------------------------------------------------------ */
function row(string $label, string $value): string
{
    return '<div class="receipt-row"><span>' . esc($label) . '</span><strong>' . $value . '</strong></div>';
}

$tripPlace = $package['place'];
$mealLabel = $meals[$mealKey];

$receipt = '<article class="receipt">'
    . '<div class="receipt-top">'
        . '<span class="success-badge">✔ Registration confirmed</span>'
        . '<h3>Thank you, ' . esc($fullname) . '!</h3>'
        . '<p>Your seat on the <strong>' . esc($package['name']) . '</strong> is reserved. Keep this receipt for your records.</p>'
        . '<div class="receipt-id">Booking ID &nbsp;<strong>' . esc($registrationId) . '</strong> &nbsp;·&nbsp; ' . esc($generatedAt) . '</div>'
    . '</div>'
    . '<div class="receipt-body"><div class="receipt-grid">'
        . '<section class="receipt-block"><h4>Traveller details</h4>'
            . row('Full name', esc($fullname))
            . row('Email', esc($email))
            . row('Mobile', esc($phone))
            . row('Date of birth', esc($dob->format('d M Y')))
            . row('Age', (string) $age)
            . row('Gender', esc($gender))
            . row('City & state', $address !== '' ? esc($address) : '—')
            . row('Emergency contact', esc($emergency))
        . '</section>'
        . '<section class="receipt-block"><h4>Trip details</h4>'
            . row('Package', esc($package['name']))
            . row('Destination', esc($tripPlace))
            . row('Duration', esc($package['duration']))
            . row('Departure', esc($departure->format('d M Y')))
            . row('Travellers', (string) $travelers)
            . row('Accommodation', esc($room['label']))
            . row('Meal preference', esc($mealLabel))
        . '</section>'
        . '<section class="receipt-cost"><h4>Payment summary</h4>'
            . row('Package rate (' . money((float) $package['price']) . ' × ' . $travelers . ')', money($baseCost))
            . row('Room upgrade', $roomCost > 0 ? money($roomCost) : 'Included')
            . row('Subtotal', money($subtotal))
            . row('Taxes & fees (5%)', money($tax))
            . '<div class="receipt-total"><span>Amount payable at boarding</span><strong>' . money($total) . '</strong></div>'
        . '</section>'
        . ($notes !== '' ? '<div class="receipt-note"><strong>Special requests:</strong> ' . esc($notes) . '</div>' : '')
        . '<section class="receipt-next"><h4>What happens next?</h4><ol>'
            . '<li>Our travel desk will call you within 24 hours to confirm your itinerary.</li>'
            . '<li>Complete the payment at the boarding point or online using your booking ID.</li>'
            . '<li>Carry a valid photo ID and arrive 45 minutes before departure.</li>'
        . '</ol></section>'
    . '</div></div>'
    . '<div class="receipt-footer"><span>Wanderly Travels · support@wanderly.example · +91 1800 123 4567</span>'
    . '<span>Cancellation: free up to 15 days before departure.</span></div>'
    . '</article>';

/* ------------------------------------------------------------------ */
/* Response                                                            */
/* ------------------------------------------------------------------ */
if (isAjax()) {
    sendJson(['success' => true, 'message' => 'Registration confirmed.', 'receipt' => $receipt, 'id' => $registrationId]);
}

$body = $receipt
    . '<div class="receipt-actions"><button type="button" class="btn btn-primary" onclick="window.print()">🖨️ Print / Save as PDF</button>'
    . '<a class="btn btn-ghost" href="index.html">Register another traveller</a></div>';

echo pageShell('Registration confirmed — ' . $registrationId, $body);
