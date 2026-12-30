<?php
declare(strict_types=1);
namespace Histeon;

use InvalidArgumentException;

/** Confronta versioni stabili. Un identificatore incerto non autorizza mai conclusioni rassicuranti. */
final class Inventario
{
    /** Per WordPress 6.4 e 6.4.0 rappresentano la stessa versione stabile. */
    public static function versione(mixed $v): ?array
    {
        if (!is_string($v) || !preg_match('/\A(?:0|[1-9][0-9]{0,5})(?:\.(?:0|[1-9][0-9]{0,5})){1,3}\z/D', $v)) {
            return null;
        }
        return array_pad(array_map('intval', explode('.', $v)), 4, 0);
    }

    private static function intervallo(array $v, array $limiti): bool
    {
        if (!array_key_exists('da', $limiti) || !is_bool($limiti['incluso'] ?? null)) {
            throw new InvalidArgumentException('Intervallo incompleto');
        }
        $min = $limiti['da'] === null ? [0,0,0,0] : self::versione($limiti['da']);
        $max = self::versione($limiti['limite'] ?? null);
        if ($min === null || $max === null || $max < $min || ($min === $max && !$limiti['incluso'])) {
            throw new InvalidArgumentException('Intervallo incoerente');
        }
        return $v >= $min && ($v < $max || ($limiti['incluso'] && $v === $max));
    }

    /** I rami indicano la prima correzione pubblicata per ciascuna serie maggiore.minore. */
    private static function neiRami(array $v, array $rami): ?bool
    {
        if (!$rami || !array_is_list($rami)) { throw new InvalidArgumentException('Rami assenti'); }
        $indice = [];
        foreach ($rami as $testo) {
            $corretta = self::versione($testo);
            if ($corretta === null) { throw new InvalidArgumentException('Ramo non valido'); }
            $chiave = $corretta[0]*1000000+$corretta[1];
            if (isset($indice[$chiave])) { throw new InvalidArgumentException('Ramo ambiguo'); }
            $indice[$chiave] = $corretta;
        }
        $ramo = $v[0]*1000000+$v[1];
        if (isset($indice[$ramo])) { return $v < $indice[$ramo]; }
        // Un buco interno alla tabella di correzioni richiede una verifica.
        return ($ramo < min(array_keys($indice)) || $ramo > max(array_keys($indice))) ? false : null;
    }

    private static function compresa(array $fascia, array $voce, array $v): ?bool
    {
        if (isset($fascia['rami'])) { return self::neiRami($v, $fascia['rami']); }
        if (isset($fascia['edizioni'])) {
            $ed = $voce['edizione'] ?? null;
            if (!is_string($ed) || !isset($fascia['edizioni'][$ed])) { return null; }
            // Per il solo avviso UpdraftPlus, la serie 1 è libera e la 2 è premium.
            if (($ed === 'free' && $v[0] !== 1) || ($ed === 'premium' && $v[0] !== 2)) { return null; }
            return self::intervallo($v, $fascia['edizioni'][$ed]);
        }
        $gruppo = $fascia['intervalli'] ?? [$fascia];
        if (!$gruppo || !array_is_list($gruppo)) { throw new InvalidArgumentException('Intervalli mancanti'); }
        $rientra = false;
        foreach ($gruppo as $regola) {
            $rientra = self::intervallo($v, $regola) || $rientra;
        }
        return $rientra;
    }

    public static function stato(array $avviso, array $inventario, bool $completo=false): string
    {
        if (!array_is_list($inventario) || !isset($avviso['tipo'],$avviso['slug'],$avviso['fascia'])) {
            return 'incerta';
        }
        $candidato = null;
        foreach ($inventario as $voce) {
            if (!is_array($voce) || !is_string($voce['tipo'] ?? null) || !is_string($voce['slug'] ?? null)) {
                return 'incerta';
            }
            if ($avviso['tipo']==='core' && $voce['tipo']==='core'
                && ($voce['slug']!=='wordpress' || ($voce['attivo'] ?? null)!==true)) { return 'incerta'; }
            if ($voce['tipo'] === $avviso['tipo'] && $voce['slug'] === $avviso['slug']) {
                if ($candidato !== null) { return 'incerta'; }
                $candidato = $voce;
            }
        }
        if ($candidato === null) { return $completo ? 'assente' : 'incerta'; }
        $v = self::versione($candidato['versione'] ?? null);
        if ($v === null || !is_bool($candidato['attivo'] ?? null)) { return 'incerta'; }
        // Altre fonti restringono i limiti storici del campione. Conservare il dubbio dove divergono.
        $id = $avviso['id'] ?? '';
        if (($id==='CVE-2022-0633' && ($candidato['edizione'] ?? null)==='free' && $v < [1,16,7,0])
            || ($id==='CVE-2020-25213' && $v < [6,0,0,0])
            || ($id==='CVE-2024-28000' && $v > [6,3,0,1] && $v < [6,4,0,0])) {
            return 'incerta';
        }
        $dentro = self::compresa($avviso['fascia'], $candidato, $v);
        if ($dentro === null) { return 'incerta'; }
        if (!$dentro) { return 'esclusa'; }
        if (!$candidato['attivo']) { return 'inattiva'; }
        $campo = $avviso['requisito'] ?? null;
        if ($campo !== null) {
            if ($campo !== 'secondo_fattore' || !is_bool($candidato[$campo] ?? null)) { return 'incerta'; }
            if (!$candidato[$campo]) { return 'condizionale'; }
        }
        return 'interessata';
    }
}
