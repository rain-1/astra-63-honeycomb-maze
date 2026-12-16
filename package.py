"""Bundle the static WebXR client into a portable desktop HTML file."""
import base64
import json
from pathlib import Path

root = Path(__file__).resolve().parent
web = root / 'web'


def uri(data, mime='text/javascript'):
    return f'data:{mime};base64,' + base64.b64encode(data).decode()


def asset(name, mime='image/jpeg'):
    return uri((web / name).read_bytes(), mime)


def module(name):
    return ((web / name).read_text()
            .replace('../../three.module.min.js', 'three')
            .replace('./three.module.min.js', 'three')
            .replace('./jsm/utils/BufferGeometryUtils.js', 'utils')
            .replace('./foil.js', 'foil').replace('./monuments.js', 'monuments').replace('./curios.js', 'curios').replace('./scenery.js', 'scenery'))


art = [asset(f'art{i}.jpg') for i in range(4)]
scene = (module('scenery.js').replace('"art" + i + ".jpg"', json.dumps(art) + '[i]')
         .replace('"rug.jpg"', json.dumps(asset('rug.jpg'))))
scene = scene.replace('"glass.jpg"', json.dumps(asset('glass.jpg')))
imports = {'foil': uri(module('foil.js').encode()), 'monuments': uri(module('monuments.js').encode()), 'curios': uri(module('curios.js').encode()), 'three': asset('three.module.min.js', 'text/javascript'),
           'utils': uri(module('jsm/utils/BufferGeometryUtils.js').encode()),
           'scenery': uri(scene.encode())}
main = module('main.js').replace('"mneme.wasm"', json.dumps(asset('mneme.wasm', 'application/wasm')))
scripts = ('<!--' + (web / 'THREE-LICENSE').read_text() + '\n' + (web / 'HOLOSPOT-LICENSE').read_text() + '-->\n'
           '<script type="importmap">' + json.dumps({'imports': imports}) +
           '</script>\n<script type="module">' + main + '</script>')
html = (web / 'index.html').read_text().replace('<script type="module" src="./main.js"></script>', scripts)
(root / 'Mneme.html').write_text(html)
