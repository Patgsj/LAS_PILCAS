const tooltip = document.getElementById('info-lote');
const lotes = document.querySelectorAll('.lote');
const camino = document.getElementById('CAMINO');
const menuBtn = document.getElementById('menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
const mobileMenuClose = document.getElementById('mobile-menu-close');
const mobileLinks = document.querySelectorAll('.mobile-menu__link');
const iconOpen = document.getElementById('menu-icon-open');
const iconClose = document.getElementById('menu-icon-close');
const galleryItems = document.querySelectorAll('.gallery-item');
const galleryLightbox = document.getElementById('gallery-lightbox');
const galleryClose = document.getElementById('gallery-close');
const galleryPrev = document.getElementById('gallery-prev');
const galleryNext = document.getElementById('gallery-next');
const lightboxImage = document.getElementById('lightbox-image');
const lightboxVideo = document.getElementById('lightbox-video');
const lightboxLocal = document.getElementById('lightbox-local');
const lightboxCaption = document.getElementById('lightbox-caption');
let currentGalleryIndex = 0;
const contactForm = document.getElementById('contact-form');
const contactSuccessModal = document.getElementById('contact-success-modal');
const contactSuccessClose = document.getElementById('contact-success-close');
const mapaContainer = document.getElementById('mapa');
let touchTooltipVisible = false;
let touchTooltipScrollStart = 0;

// --- MENÚ MÓVIL: toggle clase active, bloqueo de scroll y cierre en enlaces ---
function setMobileMenuActive(active) {
    if (!mobileMenu) return;
    if (active) {
        mobileMenu.classList.add('active');
        mobileMenu.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        if (iconOpen) iconOpen.classList.add('hidden');
        if (iconClose) iconClose.classList.remove('hidden');
    } else {
        mobileMenu.classList.remove('active');
        mobileMenu.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (iconOpen) iconOpen.classList.remove('hidden');
        if (iconClose) iconClose.classList.add('hidden');
    }
}

function openMobileMenu() {
    setMobileMenuActive(true);
}

function closeMobileMenu() {
    setMobileMenuActive(false);
}

function toggleMobileMenu() {
    const isOpen = mobileMenu && mobileMenu.classList.contains('active');
    setMobileMenuActive(!isOpen);
}

if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggleMobileMenu();
    });
}

if (mobileMenuClose) {
    mobileMenuClose.addEventListener('click', closeMobileMenu);
}

mobileLinks.forEach(function (link) {
    link.addEventListener('click', function () {
        closeMobileMenu();
    });
});

if (mobileMenu) {
    mobileMenu.addEventListener('click', function (e) {
        if (e.target === mobileMenu || e.target.classList.contains('mobile-menu__backdrop')) {
            closeMobileMenu();
        }
    });
}

// --- GALERÍA / LIGHTBOX ---
function renderGalleryItem(index, imageSrc) {
    const items = Array.from(galleryItems);
    const item = items[index];
    if (!item) return;

    const type = item.getAttribute('data-type');
    const src = imageSrc || item.getAttribute('data-src');
    const caption = item.getAttribute('data-caption') || '';

    if (type !== 'local-video') stopLocalVideo();

    if (type === 'local-video') {
        lightboxImage.classList.add('hidden');
        if (lightboxVideo) {
            lightboxVideo.classList.add('hidden');
            lightboxVideo.src = '';
        }
        if (lightboxLocal) {
            const movil = window.matchMedia('(max-width: 767px)').matches;
            // La miniatura de la grilla ya está cargada: se ve algo al instante mientras baja el video.
            const miniatura = item.querySelector('img');
            lightboxLocal.poster = (miniatura && miniatura.currentSrc) || item.getAttribute('data-poster') || '';
            lightboxLocal.src = movil ? item.getAttribute('data-src-movil') : src;
            lightboxLocal.classList.remove('hidden');
            // si el navegador no deja reproducir solo, quedan los controles
            lightboxLocal.play().catch(() => {});
        }
    } else if (type === 'video') {
        lightboxImage.classList.add('hidden');
        if (lightboxVideo) {
            lightboxVideo.classList.remove('hidden');
            lightboxVideo.src = src;
        }
    } else {
        if (lightboxImage) {
            lightboxImage.src = src;
            lightboxImage.classList.remove('hidden');
        }
        if (lightboxVideo) {
            lightboxVideo.classList.add('hidden');
            lightboxVideo.src = '';
        }
    }

    if (lightboxCaption) {
        lightboxCaption.textContent = caption;
    }
}

function stopLocalVideo() {
    if (!lightboxLocal || !lightboxLocal.getAttribute('src')) return;
    lightboxLocal.pause();
    lightboxLocal.removeAttribute('src');
    lightboxLocal.load();
    lightboxLocal.classList.add('hidden');
}

// Las fotos del lightbox pesan (1400 px) y no vienen precargadas. Si se cambia el `src`
// y se hace el fundido de entrada antes de que la nueva termine de bajar, el <img> sigue
// mostrando la anterior: reaparece un instante y después salta a la nueva. Por eso cada
// foto se descarga y decodifica aparte antes de mostrarla, y las vecinas se adelantan.
const galleryPreloads = new Map();
const galleryLoaded = new Map();
let galleryToken = 0;

function preloadGalleryImage(src) {
    if (galleryPreloads.has(src)) return galleryPreloads.get(src);
    const ready = new Promise((resolve) => {
        const img = new Image();
        // se guarda la referencia para que el navegador no suelte la foto ya decodificada
        const done = () => { galleryLoaded.set(src, img); resolve(); };
        img.onload = () => {
            if (img.decode) img.decode().catch(() => {}).then(done);
            else done();
        };
        img.onerror = resolve;
        img.fetchPriority = 'high';
        img.src = src;
    });
    galleryPreloads.set(src, ready);
    return ready;
}

function galleryItemReady(index) {
    const item = galleryItems[index];
    if (!item || item.getAttribute('data-type') !== 'image') return Promise.resolve();
    return preloadGalleryImage(item.getAttribute('data-src'));
}

function preloadGalleryNeighbours(index) {
    const total = galleryItems.length;
    [-1, 1].forEach((step) => galleryItemReady((index + step + total) % total));
}

// Con conexión lenta la foto grande puede tardar varios segundos y el lightbox quedaba
// en negro. Mientras baja se muestra la miniatura de la grilla, que ya está cargada,
// y se cambia por la grande cuando está lista.
function galleryThumbSrc(item) {
    if (item.getAttribute('data-type') !== 'image') return '';
    if (galleryLoaded.has(item.getAttribute('data-src'))) return '';
    const thumb = item.querySelector('img');
    return thumb && thumb.complete && thumb.naturalWidth ? (thumb.currentSrc || thumb.src) : '';
}

function showGalleryItem(index, token) {
    const item = galleryItems[index];
    if (!item) return;
    const reveal = () => requestAnimationFrame(() => {
        lightboxImage.classList.remove('lightbox-fading');
        if (lightboxVideo) lightboxVideo.classList.remove('lightbox-fading');
        if (lightboxLocal) lightboxLocal.classList.remove('lightbox-fading');
    });
    const thumb = galleryThumbSrc(item);
    if (thumb) {
        renderGalleryItem(index, thumb);
        reveal();
    }
    galleryItemReady(index).then(() => {
        if (token !== galleryToken) return;
        renderGalleryItem(index);
        if (!thumb) reveal();
        preloadGalleryNeighbours(index);
    });
}

function openGalleryItem(index) {
    if (!galleryLightbox) return;
    if (galleryTransitionTimeout) {
        clearTimeout(galleryTransitionTimeout);
        galleryTransitionTimeout = null;
    }
    currentGalleryIndex = index;
    const token = ++galleryToken;
    // El <img> puede traer la foto de la vez anterior: se muestra recién cuando la
    // que se pidió está lista.
    lightboxImage.classList.add('lightbox-fading');
    if (lightboxVideo) lightboxVideo.classList.remove('lightbox-fading');
    if (lightboxLocal) lightboxLocal.classList.remove('lightbox-fading');
    showGalleryItem(index, token);

    galleryLightbox.classList.remove('hidden');
    galleryLightbox.classList.add('flex');
    document.body.style.overflow = 'hidden';

    // Doble rAF: asegura que el navegador aplique display:flex antes de animar la opacidad.
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            galleryLightbox.classList.add('lightbox-visible');
        });
    });
}

// Cambia de imagen/video con un fundido leve en vez de un corte brusco.
let galleryTransitionTimeout = null;

function transitionToGalleryItem(index) {
    if (!galleryLightbox) return;

    // Actualiza el índice de inmediato (no al terminar el fundido): si el usuario
    // hace varios clics seguidos en siguiente/anterior antes de que termine la
    // transición anterior, cada clic debe avanzar desde el destino ya solicitado,
    // no desde el último índice renderizado, o los clics rápidos se pierden.
    currentGalleryIndex = index;
    const token = ++galleryToken;

    lightboxImage.classList.add('lightbox-fading');
    if (lightboxVideo) lightboxVideo.classList.add('lightbox-fading');
    if (lightboxLocal) lightboxLocal.classList.add('lightbox-fading');

    if (galleryTransitionTimeout) clearTimeout(galleryTransitionTimeout);
    // debe coincidir con la duración del transition en CSS (0.28s), si no la foto anterior alcanza a reaparecer a medio fundido
    const fadedOut = new Promise((resolve) => { galleryTransitionTimeout = setTimeout(resolve, 280); });

    // La nueva entra cuando terminó el fundido de salida.
    galleryItemReady(index);
    fadedOut.then(() => {
        if (token !== galleryToken) return;
        galleryTransitionTimeout = null;
        showGalleryItem(index, token);
    });
}

function closeGallery() {
    if (!galleryLightbox) return;
    galleryToken++; // descarta un cambio de foto que aún esté esperando su descarga
    if (galleryTransitionTimeout) {
        clearTimeout(galleryTransitionTimeout);
        galleryTransitionTimeout = null;
    }
    galleryLightbox.classList.remove('lightbox-visible');
    if (lightboxLocal) lightboxLocal.pause();
    document.body.style.overflow = '';

    setTimeout(() => {
        galleryLightbox.classList.add('hidden');
        galleryLightbox.classList.remove('flex');
        if (lightboxVideo) {
            lightboxVideo.src = '';
        }
        stopLocalVideo();
    }, 300);
}

function showNextGalleryItem(direction) {
    const items = Array.from(galleryItems);
    if (!items.length) return;
    const nextIndex = (currentGalleryIndex + direction + items.length) % items.length;
    transitionToGalleryItem(nextIndex);
}

if (galleryItems && galleryItems.length) {
    galleryItems.forEach((item, index) => {
        item.addEventListener('click', () => openGalleryItem(index));
    });
}

if (galleryClose) {
    galleryClose.addEventListener('click', closeGallery);
}

if (galleryPrev) {
    galleryPrev.addEventListener('click', () => showNextGalleryItem(-1));
}

if (galleryNext) {
    galleryNext.addEventListener('click', () => showNextGalleryItem(1));
}

// Navegación con teclado dentro de la galería (solo cuando el lightbox está visible)
document.addEventListener('keydown', (e) => {
    if (!galleryLightbox || galleryLightbox.classList.contains('hidden')) return;

    if (e.key === 'ArrowRight') {
        e.preventDefault();
        showNextGalleryItem(1);
    } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        showNextGalleryItem(-1);
    } else if (e.key === 'Escape') {
        e.preventDefault();
        closeGallery();
    }
});

if (contactSuccessClose && contactSuccessModal) {
    contactSuccessClose.addEventListener('click', () => {
        contactSuccessModal.classList.add('hidden');
        contactSuccessModal.classList.remove('flex');
    });
    contactSuccessModal.addEventListener('click', (e) => {
        if (e.target === contactSuccessModal) {
            contactSuccessModal.classList.add('hidden');
            contactSuccessModal.classList.remove('flex');
        }
    });
}

// --- TOOLTIP LÓGICA ---
let tooltipOcultarTimer = null;
function hideTooltip() {
    if (!tooltip) return;
    touchTooltipVisible = false;
    clearTimeout(tooltipOcultarTimer);
    // Una pausa corta antes de desvanecerla: al pasar de una parcela a la vecina la tarjeta no parpadea, solo se mueve.
    tooltipOcultarTimer = setTimeout(function () {
        tooltip.classList.remove('lote-tooltip--visible');   // se desvanece (la transición está en style.css)
        tooltipOcultarTimer = setTimeout(function () {
            if (tooltip.classList.contains('lote-tooltip--visible')) return;
            tooltip.classList.remove('lote-tooltip--touch');
            tooltip.style.display = 'none';
        }, 180);
    }, 50);
}

// Dos cuadros de espera para que el navegador pinte el estado inicial y la transición corra de verdad.
function mostrarTooltipSuave() {
    clearTimeout(tooltipOcultarTimer);
    requestAnimationFrame(function () {
        requestAnimationFrame(function () { tooltip.classList.add('lote-tooltip--visible'); });
    });
}

function showTooltip(e, id, estadoText, precioHTML, accionHTML, encabezadoHTML) {
    accionHTML = accionHTML || '';
    encabezadoHTML = encabezadoHTML || '';
    if (!tooltip) return;
    const isTouch = e.type.startsWith('touch');
    tooltip.style.display = 'block';

    if (isTouch) {
        tooltip.classList.add('lote-tooltip--touch');
        tooltip.innerHTML = `
            ${encabezadoHTML}
            <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:10px;">
                <div style="flex:1;min-width:0;">
                    <div class="lote-tooltip__label">Propiedad</div>
                    <div class="lote-tooltip__title text-white font-bold text-xs mb-1 truncate">${id}</div>
                    ${estadoText}
                </div>
                <div style="flex:0 0 auto;text-align:right;">
                    ${precioHTML}
                </div>
            </div>
            ${accionHTML}`;
        tooltip.style.left = '';
        tooltip.style.top = '';
        touchTooltipVisible = true;
        touchTooltipScrollStart = window.scrollY || window.pageYOffset || 0;
    } else {
        tooltip.classList.remove('lote-tooltip--touch');
        const parentRect = tooltip.parentElement ? tooltip.parentElement.getBoundingClientRect() : { left: 0, top: 0 };
        tooltip.innerHTML = `
            <div style="min-width:150px;">
                ${encabezadoHTML}
                <div class="lote-tooltip__label">Propiedad</div>
                <div class="text-white font-bold text-lg mb-1">${id}</div>
                ${estadoText}
                ${precioHTML}
                ${accionHTML}
            </div>`;
        var x = e.clientX || 0;
        var y = e.clientY || 0;
        const offset = 16;
        // Si abajo o a la derecha del cursor no cabe en pantalla, la tarjeta se da vuelta:
        // en las parcelas del borde inferior quedaba cortada y no se alcanzaba a leer.
        const ancho = tooltip.offsetWidth;
        const alto = tooltip.offsetHeight;
        const izquierda = (x + offset + ancho > window.innerWidth) ? x - offset - ancho : x + offset;
        const mapa = document.getElementById('mapa-lotes');
        const limiteAbajo = Math.min(window.innerHeight, mapa ? mapa.getBoundingClientRect().bottom : Infinity);
        const arriba = (y + offset + alto > limiteAbajo) ? y - offset - alto : y + offset;
        tooltip.style.left = (izquierda - parentRect.left) + 'px';
        tooltip.style.top = (arriba - parentRect.top) + 'px';
        tooltip.style.transform = '';
    }

    mostrarTooltipSuave();
}

// Precio de las parcelas. Única fuente de verdad de este archivo: antes el tooltip
// decía "Desde $45.000.000" para todas y el mensaje de WhatsApp cobraba $65.000.000 a
// todas salvo la 2 y la 33 — dos cifras distintas y ninguna correcta.
// Valores confirmados por el dueño el 04-09-2026: las parcelas disponibles valen
// $45.000.000, salvo las parcelas 5 a 10, que valen $55.000.000. Las que no están
// disponibles no llevan precio porque no están a la venta.
// El 24-12-2026 se indicó que por el momento todas valen $45.000.000. Para volver a
// cobrar distinto las parcelas 5 a 10, anotar sus números en esta lista.
const PARCELAS_55_MILLONES = [];
const formatoCLP = new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0
});

// Los ids del SVG son "LOTE-2" y también "LOTE_14": se toma el número, no el separador.
function numeroDeParcela(lote) {
    const match = (lote.getAttribute('id') || '').match(/(\d+)/);
    return match ? Number(match[1]) : null;
}

function precioDeParcela(lote) {
    if (!lote.classList.contains('disponible')) return null;
    const numero = numeroDeParcela(lote);
    return PARCELAS_55_MILLONES.includes(numero) ? 55000000 : 45000000;
}

// El plano ya no salta a WhatsApp: abre el asistente, que responde al instante con la
// ficha de esa parcela (valor, estado, fase 2 y descarga en Word) y recién al final
// deriva a un humano, ya con el interesado precalificado.
function accionParcela(lote) {
    if (lote.classList.contains('disponible')) {
        return { texto: 'Consultar esta parcela', pista: 'Clic para consultar esta parcela' };
    }
    // Reservadas y en trámite todavía se pueden liberar: si no ofrecen ninguna acción,
    // el interesado se queda sin nada que hacer.
    if (lote.classList.contains('reservado') || lote.classList.contains('tramite')) {
        return { texto: 'Ver esta parcela', pista: 'Clic para consultar esta parcela' };
    }
    return null;
}

// El widget expone window.chatAsistente al cargar. Si todavía no está (script defer
// que no llegó, o worker caído), el clic no queda muerto: cae al formulario. Sin este
// respaldo, quitar los botones de WhatsApp dejaría la página sin ningún canal.
function abrirAsistente(opciones, medicion) {
    if (window.chatAsistente && window.chatAsistente.abrir) {
        window.chatAsistente.abrir(opciones);
        if (window.registrarLead && medicion) {
            window.registrarLead('asistente_abierto', medicion);
        }
        return true;
    }
    window.location.hash = 'contacto';
    return false;
}

// Antes la única forma de consultar por una parcela era hacer clic en el polígono,
// y ese clic estaba desactivado en dispositivos táctiles: en móvil el mapa no
// llevaba a ningún contacto.
//
// En táctil se pinta un botón real dentro del tooltip. En escritorio no sirve un
// botón: el tooltip persigue al cursor (se reposiciona en cada mousemove), así que
// nunca se podría alcanzar. Ahí va una pista, y el clic sobre la parcela hace el
// trabajo.
function accionDeParcela(lote, esTactil) {
    const accion = accionParcela(lote);
    if (!accion) return '';

    if (!esTactil) {
        return '<div class="lote-tooltip__pista">' + accion.pista + '</div>';
    }

    return '<button type="button" class="lote-tooltip__cta" data-parcela="' + numeroDeParcela(lote) + '">'
         + accion.texto + '</button>';
}

// Compradores de las parcelas vendidas, con su autorización. La foto y el nombre son los mismos
// que ya se publican en arriagadaconsultores.cl/parcelacion-las-pilcas. Clave = número de parcela.
const PROPIETARIOS = {
    1:  { nombre: 'Hector Gallegos',   foto: './assets/img/propietarios/lote-1-hector-gallegos.webp' },
    34: { nombre: 'Claudio Rodriguez', foto: './assets/img/propietarios/lote-34-claudio-rodriguez.webp' }
};

function propietarioHTML(lote) {
    const propietario = PROPIETARIOS[numeroDeParcela(lote)];
    if (!propietario) return '';
    return '<div class="lote-tooltip__propietario">'
         + '<img src="' + propietario.foto + '" alt="Propietario ' + propietario.nombre + '" width="56" height="56">'
         + '<div><div class="lote-tooltip__propietario-rol">Nuevo propietario</div>'
         + '<div class="lote-tooltip__propietario-nombre">' + propietario.nombre + '</div></div>'
         + '</div>';
}

// Eventos para lotes
lotes.forEach(lote => {
    const handleMove = (e) => {
        const id = lote.getAttribute('id').replace('-', ' ');
        let estadoText = "";
        let precioHTML = "";
        let encabezadoHTML = "";

        if (lote.classList.contains('vendido')) {
            estadoText = '<span class="lote-tooltip__estado lote-tooltip__estado--vendida">Vendida</span>';
            encabezadoHTML = propietarioHTML(lote);
        } else if (lote.classList.contains('reservado')) {
            estadoText = '<span class="lote-tooltip__estado lote-tooltip__estado--reservada">Reservada</span>';
        } else if (lote.classList.contains('tramite')) {
            estadoText = '<span class="lote-tooltip__estado lote-tooltip__estado--tramite">En trámite</span>';
        } else {
            estadoText = '<span class="lote-tooltip__estado lote-tooltip__estado--disponible">Disponible</span>';
            precioHTML = '<div class="precio-lote mt-4 text-white font-light border-t border-white/10 pt-2">' + formatoCLP.format(precioDeParcela(lote)) + '</div>';
        }

        showTooltip(e, id, estadoText, precioHTML, accionDeParcela(lote, e.type.startsWith('touch')), encabezadoHTML);
    };

    lote.addEventListener('mousemove', handleMove);
    lote.addEventListener('mouseenter', handleMove);
    lote.addEventListener('touchstart', (e) => {
        handleMove(e);
        // Evitar que el primer toque abra WhatsApp si solo queremos ver el tooltip
    }, {passive: true});

    lote.addEventListener('mouseleave', () => {
        hideTooltip();
    });
    
    lote.addEventListener('click', (e) => {
        // En táctiles el tap solo muestra el tooltip; ahí está el botón de consulta.
        const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        if (isTouchDevice) return;

        if (!accionParcela(lote)) return;

        const numero = numeroDeParcela(lote);
        abrirAsistente({ parcela: numero }, { seccion: 'mapa-lotes', cta: 'parcela-' + numero });
    });
});

// Tooltip para camino (Ruta N-31)
if (camino) {
    const handleCamino = (e) => {
        if (!tooltip) return;
        tooltip.style.display = 'block';
        tooltip.innerHTML = `
            <div style="min-width:180px">
                <div class="lote-tooltip__label">Vialidad</div>
                <div class="text-white font-bold text-xl mb-1">Ruta N-31</div>
                <div class="text-gray-400 camino-nota">Camino de acceso principal</div>
            </div>`;
        
        let x = e.clientX || (e.touches ? e.touches[0].clientX : 0);
        let y = e.clientY || (e.touches ? e.touches[0].clientY : 0);
        const offset = e.type.startsWith('touch') ? -100 : 52;
        
        tooltip.style.left = (x + (e.type.startsWith('touch') ? -90 : 52)) + 'px';
        tooltip.style.top = (y + offset) + 'px';
        mostrarTooltipSuave();
    };

    camino.addEventListener('mousemove', handleCamino);
    camino.addEventListener('touchstart', handleCamino, {passive: true});
    camino.addEventListener('mouseleave', () => {
        hideTooltip();
    });
}

// Cerrar tooltip táctil al tocar una zona del mapa que no sea un lote
if (mapaContainer) {
    mapaContainer.addEventListener('click', (e) => {
        if (!touchTooltipVisible || !tooltip) return;
        const target = e.target;
        const isLote = target.closest && target.closest('.lote');
        if (!isLote) {
            hideTooltip();
        }
    });
}

// --- SCROLLSPY ---
const sections = document.querySelectorAll('header[id], section[id]');
const navLinks = document.querySelectorAll('#main-nav a[href^="#"], .mobile-menu__link[href^="#"]');

const observerOptions = {
    root: null,
    rootMargin: '-20% 0px -70% 0px',
    threshold: 0
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            // «El entorno» no tiene enlace propio en el menú: cuenta como parte de Ubicación.
            const idCrudo = entry.target.getAttribute('id');
            const id = idCrudo === 'entorno' ? 'ubicacion' : idCrudo;
            navLinks.forEach(link => {
                link.classList.remove('text-emerald-500');
                link.classList.remove('mobile-menu__link--active');
                if (link.getAttribute('href') === `#${id}`) {
                    // Desktop
                    if (link.closest('#main-nav')) {
                        link.classList.add('text-emerald-500');
                    }
                    // Móvil
                    if (link.classList.contains('mobile-menu__link')) {
                        link.classList.add('mobile-menu__link--active');
                    }
                }
            });
        }
    });
}, observerOptions);

sections.forEach(section => observer.observe(section));

// --- NAV: transparente en el tope (hero), fondo aparece al hacer scroll ---
const mainNav = document.getElementById('main-nav');
const NAV_SCROLL_THRESHOLD = 80;

function updateNavVisibility() {
    if (!mainNav) return;
    if (window.scrollY <= NAV_SCROLL_THRESHOLD) {
        mainNav.classList.remove('nav--scrolled');
    } else {
        mainNav.classList.add('nav--scrolled');
    }
}

window.addEventListener('scroll', updateNavVisibility, { passive: true });
updateNavVisibility();

// --- HERO: video de fondo en bucle ---
// La imagen del hero carga primero y es el LCP; el video se pide después, sin audio, y
// se funde encima cuando ya está reproduciendo. No se carga con "reducir movimiento" ni
// con ahorro de datos, y se pausa cuando el hero sale de pantalla.
// El .mp4 se cachea un año (.htaccess): si se cambia el video, subir la versión del nombre ("v2" → "v3").
(function () {
    const video = document.getElementById('hero-video');
    if (!video) return;
    const conexion = navigator.connection;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (conexion && (conexion.saveData || /(^|-)2g$/.test(conexion.effectiveType || ''))) return;

    const ancho = window.innerWidth < 768 ? 854 : 1280;
    video.addEventListener('playing', () => video.classList.add('hero-video--visible'), { once: true });
    video.src = './assets/video/hero-bucle-v8-' + ancho + '.mp4';
    video.play().catch(() => {}); // si el navegador bloquea el autoplay, queda la imagen

    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entradas) => {
            if (entradas[0].isIntersecting) video.play().catch(() => {});
            else video.pause();
        }).observe(video);
    }
})();

// --- FAQ: apertura/cierre fluido con CSS grid-template-rows (sin reflow por frame) ---
// La estructura (details[open] + .faq-answer) está en el HTML; el JS solo togglea la clase.
// Reserva el alto de la lista para el peor caso (todas cerradas + la respuesta más larga abierta).
function medirListaFaq() {
    const lista = document.querySelector('#faq .faq-lista');
    if (!lista) return;
    lista.style.setProperty('--faq-lista-alto', '0px');
    if (!window.matchMedia('(min-width: 64rem)').matches) return;
    const abiertas = Array.from(lista.querySelectorAll('.faq-answer')).reduce(function (s, a) { return s + a.offsetHeight; }, 0);
    const masLarga = Math.max.apply(null, Array.from(lista.querySelectorAll('.faq-answer > p')).map(function (p) { return p.scrollHeight; })) + 24;
    lista.style.setProperty('--faq-lista-alto', Math.ceil(lista.offsetHeight - abiertas + masLarga) + 'px');
}
(function () {
    let t;
    const medir = function () { clearTimeout(t); t = setTimeout(medirListaFaq, 150); };
    window.addEventListener('resize', medir);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(medirListaFaq); else window.addEventListener('load', medirListaFaq);
    medirListaFaq();
})();

// Abrir y cerrar una respuesta: el diseño se resuelve UNA vez y la animación solo mueve capas
// (recorte de la respuesta + desplazamiento de las preguntas de abajo + opacidad). Sin recalcular el diseño en cada cuadro.
(function () {
    const lista = document.querySelector('#faq .faq-lista');
    if (!lista) return;
    const items = Array.from(lista.querySelectorAll('details.faq-item'));
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
    const DURACION = 520;
    const CURVA = 'cubic-bezier(0.4, 0, 0.2, 1)';
    let terminarPendiente = null;   // cierra al instante la animación en curso, si la hay

    items.forEach(function (detail) {
        const summary = detail.querySelector('summary');
        if (!summary) return;
        summary.addEventListener('click', function (e) {
            e.preventDefault();
            if (terminarPendiente) terminarPendiente();

            const raiz = document.documentElement;
            raiz.classList.add('sin-snap');
            clearTimeout(window.__faqSnapTimer);
            window.__faqSnapTimer = setTimeout(function () { raiz.classList.remove('sin-snap'); }, DURACION + 250);

            const abre = !detail.classList.contains('faq-open');
            detail.classList.toggle('faq-activa', abre);          // chevron y color: de inmediato
            if (sinMovimiento.matches || !detail.animate) { detail.classList.toggle('faq-open', abre); return; }

            const respuesta = detail.querySelector('.faq-answer');
            const parrafo = respuesta.querySelector('p');
            if (abre) detail.classList.add('faq-open');            // al abrir, el diseño final queda resuelto desde el primer cuadro
            const alto = respuesta.getBoundingClientRect().height;  // alto de la respuesta abierta
            const debajo = items.slice(items.indexOf(detail) + 1);
            const opciones = { duration: DURACION, easing: CURVA, fill: 'both' };
            const animaciones = [];

            animaciones.push(respuesta.animate(
                [{ clipPath: abre ? 'inset(0 0 100% 0)' : 'inset(0 0 0 0)' }, { clipPath: abre ? 'inset(0 0 0 0)' : 'inset(0 0 100% 0)' }], opciones));
            animaciones.push(parrafo.animate(
                abre ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }],
                { duration: Math.round(DURACION * 0.7), delay: abre ? Math.round(DURACION * 0.2) : 0, easing: 'ease', fill: 'both' }));
            debajo.forEach(function (it) {
                animaciones.push(it.animate(
                    abre ? [{ transform: 'translateY(' + (-alto) + 'px)' }, { transform: 'translateY(0)' }]
                         : [{ transform: 'translateY(0)' }, { transform: 'translateY(' + (-alto) + 'px)' }], opciones));
            });

            const terminar = function () {
                if (terminarPendiente !== terminar) return;
                terminarPendiente = null;
                animaciones.forEach(function (a) { a.cancel(); });
                if (!abre) detail.classList.remove('faq-open');    // al cerrar, el diseño final se confirma al terminar
            };
            terminarPendiente = terminar;
            Promise.all(animaciones.map(function (a) { return a.finished; })).then(terminar).catch(function () {});
        });
    });
})();

// --- CTA QUE ABREN EL ASISTENTE ---
// Mismo patrón que arriagadaconsultores.cl: un atributo en el markup y un handler
// delegado, así los botones que arma el JS (el del tooltip del plano) también quedan
// cubiertos sin instrumentarlos uno por uno.
document.addEventListener('click', (e) => {
    if (!e.target.closest) return;

    const botonParcela = e.target.closest('[data-parcela]');
    if (botonParcela) {
        e.preventDefault();
        const numero = Number(botonParcela.getAttribute('data-parcela'));
        abrirAsistente({ parcela: numero }, { seccion: 'mapa-lotes', cta: 'parcela-' + numero });
        hideTooltip();
        return;
    }

    const boton = e.target.closest('[data-abrir-asistente]');
    if (!boton) return;

    e.preventDefault();
    const seccion = boton.closest('header, nav, section[id], #mobile-menu');
    abrirAsistente(null, {
        seccion: (seccion && (seccion.id || seccion.tagName.toLowerCase())) || 'sin-seccion',
        cta: (boton.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)
    });
});
