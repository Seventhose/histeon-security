<?php
declare(strict_types=1);
// Connettore portabile. Tenere questo file fuori dalla radice pubblica.
// Uso da terminale con PHP 8.1 o successivo e senza configurazioni esterne.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
ini_set('display_errors', '0');
ini_set('log_errors', '0');

function hsVersione(?string $v): ?string
{
    return $v !== null && preg_match('/\A(?:0|[1-9][0-9]{0,5})(?:\.(?:0|[1-9][0-9]{0,5})){1,3}\z/D', $v) ? $v : null;
}

function hsElenco(string $dir): array
{
    if (is_link($dir) || realpath($dir) !== $dir || !is_dir($dir) || !($h = @opendir($dir))) {
        return [];
    }
    $nomi = [];
    try {
        while (($nome = readdir($h)) !== false) {
            if ($nome[0] === '.') { continue; }
            if (count($nomi) >= 10000) { throw new RuntimeException(); }
            $nomi[] = $nome;
        }
    } finally { closedir($h); }
    sort($nomi, SORT_STRING);
    return $nomi;
}

function hsTesta(string $file): string
{
    clearstatcache(true);
    $prima = @lstat($file);
    if (!$prima || ($prima['mode'] & 0170000) !== 0100000 || $prima['nlink'] !== 1 ||
        is_link($file) || realpath($file) !== $file || !($h = @fopen($file, 'rb'))) { return ''; }
    try {
        $dopo = fstat($h);
        clearstatcache(true);
        if (!$dopo || $dopo['ino'] !== $prima['ino'] || $dopo['dev'] !== $prima['dev'] ||
            $dopo['nlink'] !== 1 || realpath($file) !== $file) { return ''; }
        return str_replace("\r", "\n", (string) fread($h, 8192));
    } finally { fclose($h); }
}

function hsCampo(string $testo, string $campo): string
{
    if (!preg_match('~^[ \t/*#@]*(?:<\?php[ \t]*)?' . $campo . ':[ \t]*(.*)$~im', $testo, $m)) { return ''; }
    return trim((string) preg_replace('~(?:\*/|\?>).*$~', '', $m[1]));
}

function hsVoce(array &$voci, string $tipo, string $file, string $slug): void
{
    static $letti = 0;
    if (++$letti > 10000) { throw new RuntimeException(); }
    if (!preg_match('/\A[a-z0-9][a-z0-9_-]{0,99}\z/', $slug) || strtolower(basename($file)) === 'wp-config.php') { return; }
    $testo = hsTesta($file);
    if (hsCampo($testo, $tipo === 'plugin' ? 'Plugin Name' : 'Theme Name') === '') { return; }
    if (count($voci) >= 2000) { throw new RuntimeException(); }
    $voci[] = ['tipo'=>$tipo, 'slug'=>$slug, 'versione'=>hsVersione(hsCampo($testo, 'Version')), 'attivo'=>null];
}

try {
    if ($argc !== 2 || is_link($argv[1]) || !($dir = realpath($argv[1])) || !is_dir($dir)) {
        throw new RuntimeException();
    }
    $s = DIRECTORY_SEPARATOR;
    $testo = hsTesta($dir.$s.'wp-includes'.$s.'version.php');
    if (!preg_match('~^[ \t]*\$wp_version\s*=\s*[\'"]([^\'"\s]+)[\'"]\s*;~m', $testo, $m)) { throw new RuntimeException(); }
    $voci = [['tipo'=>'core', 'slug'=>'wordpress', 'versione'=>hsVersione($m[1]), 'attivo'=>true]];
    $plugin = $dir.$s.'wp-content'.$s.'plugins';
    foreach (hsElenco($plugin) as $nome) {
        $p = $plugin.$s.$nome;
        if (is_link($p)) { continue; }
        if (is_file($p) && str_ends_with($nome, '.php')) {
            hsVoce($voci, 'plugin', $p, substr($nome, 0, -4));
        } elseif (is_dir($p)) {
            foreach (hsElenco($p) as $file) {
                if (strlen($nome.$s.$file) <= 190 && preg_match('~\A[A-Za-z0-9_][A-Za-z0-9_.-]*\.php\z~', $file)) {
                    hsVoce($voci, 'plugin', $p.$s.$file, $nome);
                }
            }
        }
    }
    $temi = $dir.$s.'wp-content'.$s.'themes';
    foreach (hsElenco($temi) as $nome) {
        $p = $temi.$s.$nome;
        if (!is_link($p) && is_dir($p)) { hsVoce($voci, 'tema', $p.$s.'style.css', $nome); }
    }
    echo json_encode(['completo'=>false, 'componenti'=>$voci], JSON_THROW_ON_ERROR), "\n";
} catch (Throwable) {
    fwrite(STDERR, "Lettura interrotta. Indicare una cartella WordPress locale accessibile e regolare.\n");
    exit(2);
}
