# Fuentes, créditos y condiciones de uso

## Autoría

La iniciativa, la dirección y las pruebas de juego nacieron en Villa Cura Brochero, Córdoba, Argentina, por iniciativa de **Ezequiel Fdeil**. En el desarrollo con **OpenAI Codex** se experimentó con distintas iteraciones, hasta **Astra 6.3**, denominación usada durante el proyecto. La IA colaboró en la programación, el guion, la construcción procedural de los escenarios, la síntesis de música y las pruebas. La ejecución del juego no requiere una clave de OpenAI.

Este es un proyecto independiente. Las instituciones que se mencionan son fuentes de consulta.

## Historia

| Tema | Fuentes consultadas |
| --- | --- |
| Ejercitantes, recorridos de las sierras, visita de Juárez Celman y viaje de Catalina | [Santuario del Santo Cura Brochero](https://santocurabrochero.com.ar/los-viajes-del-santo-cura-brochero/) y [material educativo de la Provincia de Córdoba](https://www.igualdadycalidadcba.gov.ar/SIPEC-CBA/publicaciones/brochero16.pdf#page=20). |
| La Casa de Ejercicios y el colegio | [Memorias de Catalina, capítulo XVI](https://esclavascorazonjesus.org/wp-content/uploads/2022/04/MEMORIAS-CATALINA-DE-MARIA.pdf#page=46), [biografía de la congregación](https://esclavascorazonjesus.org/fundadora-madre-catalina/5/) y [Municipalidad de Villa Cura Brochero](https://villacurabrochero.gov.ar/turista/centro-historico-cultural-y-religioso/). |
| La invitación al gobernador y la comunicación del valle | [Investigación de EdICALA](https://www.icala.org.ar/publicaciones/Libros-EdICALA/Recanati-Cura%20Brochero-digital.pdf#page=67). La conversación sobre el turismo es una escena imaginada para el guion. |
| Vendaval, planta del edificio y ampliaciones | [Historia del Santuario](https://santocurabrochero.com.ar/historia-del-santuario/). Las tres naves corresponden a distintas etapas de la obra. |
| Cambio de nombre de la villa | [Material educativo de Córdoba, sección 5](https://www.igualdadycalidadcba.gov.ar/SIPEC-CBA/publicaciones/brochero16.pdf#page=23). |
| Últimos años y fallecimiento | [Libreto de la ceremonia de 2016](https://www.vatican.va/news_services/liturgy/libretti/2016/20161016-libretto-canonizzazione.pdf#page=20). La [guía](GUIA.md) explica cómo se trataron los testimonios sobre su enfermedad. |
| Beatificación y canonización | [Santa Sede, 14 de septiembre de 2013](https://press.vatican.va/content/salastampa/it/bollettino/pubblico/2013/09/14/0574/01271.html) y [homilía de Francisco, 16 de octubre de 2016](https://www.vatican.va/content/francesco/es/homilies/2016/documents/papa-francesco_20161016_omelia-canonizzazione.html). |

Las tareas, los personajes secundarios y los diálogos dramatizan la historia. Los textos de los documentos enlazados y sus imágenes mantienen sus propios derechos.

## Arte y referencias

- Los modelos de Brochero, los vecinos, la mula, la vegetación, la arquitectura y sus movimientos se construyen con geometría y código del proyecto. Dos fotografías históricas de Brochero joven y mayor aportadas al inicio orientaron el diseño del personaje. No se incluyen los originales.
- Para el templo se consultaron la [vista aérea publicada por Cadena 3](https://www.cadena3.com/admin/playerswf/fotos/ARCHI_694304.jpg) y la [vista de la plaza de Argentina.gob.ar](https://www.argentina.gob.ar/sites/default/files/iglesia_cura_brochero_-_viajaxarg.jpg). La maqueta 3D interpreta las proporciones, colores y alturas.
- Las texturas de [terreno](docs/arte/tiles.png) y [cielo](docs/arte/sky.png) se generaron para el proyecto con las herramientas de imagen de OpenAI en ChatGPT. Las capturas son del juego funcionando en Chromium.
- La versión previa usó fotografías de [Catalina de María Rodríguez en Infobae](https://www.infobae.com/sociedad/2017/11/25/beatifican-hoy-a-catalina-de-maria-rodriguez-fundadora-de-la-1a-orden-femenina-de-apostolado/), [Miguel Juárez Celman en Argentina.gob.ar](https://www.argentina.gob.ar/sites/default/files/mjc.jpg) y [la canonización en la galería del Vaticano](https://www.vatican.va/content/francesco/es/events/event.dir.html/content/vaticanevents/es/2016/10/16/canonizzazione.html). Las imágenes de la ceremonia pertenecen a L’Osservatore Romano / Vatican Media. Ver [condiciones del portal](https://www.vatican.va/content/vatican/en/legal-notes.html). La escena conserva los paños simbólicos originales en la fachada de San Pedro.
- Retratos de dominio público en Wikimedia Commons: [Madre Catalina](https://commons.wikimedia.org/wiki/File:Madre_Catalina_de_Mar%C3%ADa_Rodr%C3%ADguez.jpg), [Miguel Juárez Celman](https://commons.wikimedia.org/wiki/File:JuarezCelman.jpg) y [Francisco en Filadelfia, 26 de septiembre de 2015](https://commons.wikimedia.org/wiki/File:Pope_Francis_Philadelphia_2015_(cropped).jpg), foto de Nick Ameen, Guardia Costera de EE. UU. La foto de Francisco es un retrato de contexto.

## Voces, música y ambiente

- [Generador de Voz](https://generadordevoz.com/idiomas/espanol-argentino/) produjo voces sintéticas en español argentino. La primera tanda empleó a Tomás y Elena, con edición por personaje. El guion está en [phrases.js](camp/phrases.js). Los archivos `docs/audio/d0.mp3` a `d214.mp3` incluyen material de versiones anteriores. [envelope.js](camp/envelope.js) conserva duraciones y niveles de señal para mover la boca.
- El servicio admite el [uso de los audios en proyectos comerciales](https://generadordevoz.com/terminos/). Son interpretaciones sintéticas. No los presentes como grabaciones de Brochero, Catalina, Juárez Celman o Francisco. No se otorgan derechos sobre el servicio o sus modelos de voz.
- **Luz del atrio**, **Huella serrana**, **Antes de la lluvia** y **Un valle en calma** son composiciones instrumentales creadas para el juego. [partitura.py](camp/partitura.py) sintetiza y mezcla los bucles con NumPy y los codifica con FFmpeg. Los cuatro archivos se llaman `tema0.mp3` a `tema3.mp3`.
- El viento, las señales, los golpes y el ambiente se generan en el navegador con [Web Audio](camp/mezcla.js). Las acciones se sincronizan desde [oficios.js](camp/oficios.js) y [sounds.js](camp/sounds.js).

## Licencias

La [licencia MIT del proyecto](LICENSE) cubre el código, la documentación y las aportaciones propias de arte, texto y música en la medida en que sus autores puedan licenciarlas. Conservá los avisos al distribuir copias o partes sustanciales. Podés modificar el juego, distribuirlo y venderlo.

Se incluye [Three.js r170](https://github.com/mrdoob/three.js/tree/r170) en una distribución empaquetada para navegador. Se conserva su [aviso MIT](licencias/THREE.txt) en el repositorio y en ambas compilaciones. Node.js, Playwright, Chromium, Python, NumPy y FFmpeg se usan como herramientas externas. Cada una mantiene su propia licencia.
