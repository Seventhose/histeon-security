"""Confronto statico con lo ZIP ufficiale già presente. Non esegue il programma Windows."""
from hashlib import sha256
from pathlib import Path
from struct import unpack_from
import sys
import zipfile


def impronta(f):
    valore = sha256()
    while parte := f.read(1024 * 1024):
        valore.update(parte)
    return valore.digest()


def allinea(n, multiplo):
    return ((n + multiplo - 1) // multiplo) * multiplo


def sezioni(b):
    h = unpack_from('<I', b, 60)[0]
    assert b[h:h+4] == b'PE\0\0'
    processore, numero = unpack_from('<HH', b, h + 4)
    header = h + 24
    assert processore == 0x8664 and unpack_from('<H', b, header)[0] == 0x20b
    inizio = unpack_from('<I', b, header + 16)[0]
    memoria, disco = unpack_from('<II', b, header + 32)
    dimensione, precedenti = unpack_from('<II', b, header + 56)
    indici = header + unpack_from('<H', b, h + 20)[0]
    pos = allinea(precedenti, memoria)
    dati = {}
    for i in range(numero):
        p = indici + 40 * i
        nome, virtuale, indirizzo, byte, offset = unpack_from('<8sIIII', b, p)
        nome = nome.rstrip(b'\0')
        assert nome not in dati and indirizzo == pos, nome
        assert byte % disco == 0 and offset % disco == 0 and offset + byte <= len(b)
        assert not byte or offset >= precedenti
        assert byte <= allinea(virtuale, memoria), nome
        pos = indirizzo + allinea(virtuale, memoria)
        precedenti = offset + byte if byte else precedenti
        dati[nome] = (indirizzo, virtuale, memoryview(b)[offset:offset+byte])
    assert pos == dimensione and numero == 15
    assert dati[b'.text'][0] <= inizio < sum(dati[b'.text'][:2])
    for indice, nome in [(2, b'.rsrc'), (5, b'.reloc')]:
        assert unpack_from('<II', b, header + 112 + 8 * indice) == dati[nome][:2]
    return dati


ufficiale = Path(sys.argv[1])
cartella = Path(sys.argv[2])
with ufficiale.open('rb') as origine:
    assert impronta(origine).hex() == '20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd'
with zipfile.ZipFile(ufficiale) as z:
    componenti = set(z.namelist()) - {'electron.exe', 'resources/default_app.asar'}
    extra = {'connettore/rileva.php', 'Guida.txt', 'Histeon Security.exe', 'resources/app.asar',
             'Esempi/catalogo-di-prova.sql.gz', 'Esempi/catalogo-prima.sql.gz', 'Esempi/negozio-prima.json', 'LICENSE-Histeon.txt'}
    inclusi = {f.relative_to(cartella).as_posix() for f in cartella.rglob('*') if f.is_file()}
    assert inclusi == componenti | extra
    for p in componenti:
        with z.open(p) as originale, (cartella / p).open('rb') as copia:
            assert impronta(originale) == impronta(copia), p
    sezioni_originali = sezioni(z.read('electron.exe'))
risultato = sezioni((cartella / 'Histeon Security.exe').read_bytes())
assert list(risultato) == list(sezioni_originali)
for nome, (indirizzo, dimensione, contenuto) in risultato.items():
    i, d, originale = sezioni_originali[nome]
    if nome != b'.reloc':
        assert indirizzo == i
    if nome == b'.rsrc':
        continue
    assert dimensione == d
    if nome != b'.rdata':
        assert sha256(originale).digest() == sha256(contenuto).digest()
        continue
    # Le sei opzioni controllate anche dalla libreria Electron sono le sole modifiche ai dati costanti.
    modifiche = []
    for p in range(0, len(originale), 65536):
        a, b = originale[p:p+65536], contenuto[p:p+65536]
        if a != b:
            modifiche.extend((p+k, x, y) for k, (x, y) in enumerate(zip(a, b)) if x != y)
    assert len(modifiche) == 6 and modifiche[-1][0] - modifiche[0][0] == 7
    assert all({x, y} == {48, 49} for _, x, y in modifiche)
print('OK PE x64 con 15 sezioni allineate, codice originale e', len(componenti), 'file di Electron identici allo ZIP ufficiale.')
