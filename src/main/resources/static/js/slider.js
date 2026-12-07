// Hero image slider for the home page
let slideIndex = 0;
let slideTimer = null;

function stopAutoSlide() {
    clearInterval(slideTimer);
    slideTimer = null;
}

function startAutoSlide() {
    stopAutoSlide();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    slideTimer = setInterval(() => changeSlide(1, true), 6000);
}

function showSlides() {
    const slides = document.getElementsByClassName('hero-slide');
    const dots = document.getElementsByClassName('indicator');
    if (!slides.length) return;
    if (slideIndex >= slides.length) slideIndex = 0;
    if (slideIndex < 0) slideIndex = slides.length - 1;
    for (let i = 0; i < slides.length; i++) {
        slides[i].classList.toggle('active', i === slideIndex);
        slides[i].setAttribute('aria-hidden', i === slideIndex ? 'false' : 'true');
    }
    for (let i = 0; i < dots.length; i++) {
        dots[i].classList.toggle('active', i === slideIndex);
        dots[i].setAttribute('aria-current', i === slideIndex ? 'true' : 'false');
    }
}

function changeSlide(n, fromTimer) {
    slideIndex += n;
    showSlides();
    if (!fromTimer) startAutoSlide();
}

function currentSlide(n) {
    slideIndex = n - 1;
    showSlides();
    startAutoSlide();
}

document.addEventListener('DOMContentLoaded', () => {
    const slider = document.querySelector('.hero-slider');
    if (!slider) return;
    showSlides();
    startAutoSlide();

    slider.addEventListener('mouseenter', stopAutoSlide);
    slider.addEventListener('mouseleave', startAutoSlide);
    document.addEventListener('visibilitychange', () => (document.hidden ? stopAutoSlide() : startAutoSlide()));

    // Swipe support on touch devices
    let startX = null;
    slider.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', e => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        if (Math.abs(dx) > 45) changeSlide(dx < 0 ? 1 : -1);
        startX = null;
    }, { passive: true });

    // Keyboard arrows when the slider has focus
    slider.setAttribute('tabindex', '0');
    slider.setAttribute('aria-roledescription', 'carousel');
    slider.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') changeSlide(1);
        if (e.key === 'ArrowLeft') changeSlide(-1);
    });
});
