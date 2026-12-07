/* ============================================================
   NADCHATHRA MAHAL - shared UI behaviour (loaded on every page)
   ============================================================ */
(function () {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Mobile navigation ---------- */
    function initNav() {
        document.querySelectorAll('.navbar').forEach(nav => {
            const toggle = nav.querySelector('.nav-toggle');
            const links = nav.querySelector('.nav-links');
            if (!toggle || !links) return;
            const close = () => {
                nav.classList.remove('open');
                toggle.setAttribute('aria-expanded', 'false');
            };
            toggle.addEventListener('click', () => {
                const open = nav.classList.toggle('open');
                toggle.setAttribute('aria-expanded', String(open));
            });
            document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
            document.addEventListener('click', e => { if (!nav.contains(e.target)) close(); });
            window.addEventListener('resize', () => { if (window.innerWidth > 900) close(); });
        });
        const onScroll = () => document.body.classList.toggle('scrolled', window.scrollY > 8);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
    }

    /* ---------- Tables become cards on small screens ---------- */
    function initTables() {
        document.querySelectorAll('table').forEach(table => {
            const heads = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
            if (!heads.length) return;
            table.classList.add('responsive-table');
            table.querySelectorAll('tbody tr').forEach(tr => {
                [...tr.children].forEach((td, i) => {
                    if (!td.hasAttribute('data-label') && heads[i]) td.setAttribute('data-label', heads[i]);
                });
            });
        });
    }

    /* ---------- Alerts: close button + auto-dismiss for success ---------- */
    function dismiss(alert) {
        alert.classList.add('alert-leaving');
        setTimeout(() => alert.remove(), 300);
    }
    function initAlerts() {
        document.querySelectorAll('.alert').forEach(alert => {
            if (alert.classList.contains('alert-static') || alert.querySelector('.alert-close')) return;
            if (alert.style.display === 'none') return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'alert-close';
            btn.setAttribute('aria-label', 'Dismiss');
            btn.innerHTML = '&times;';
            btn.addEventListener('click', () => dismiss(alert));
            alert.appendChild(btn);
            if (alert.classList.contains('alert-success')) {
                setTimeout(() => { if (document.body.contains(alert)) dismiss(alert); }, 7000);
            }
        });
    }

    /* ---------- Styled confirm dialog ---------- */
    let dialog;
    function confirmDialog(message, { okText = 'Confirm', danger = true } = {}) {
        if (!dialog) {
            dialog = document.createElement('div');
            dialog.className = 'ui-dialog-backdrop';
            dialog.innerHTML = `
                <div class="ui-dialog" role="alertdialog" aria-modal="true" aria-labelledby="ui-dialog-msg">
                    <div class="ui-dialog-icon" aria-hidden="true">!</div>
                    <p id="ui-dialog-msg" class="ui-dialog-msg"></p>
                    <div class="ui-dialog-actions">
                        <button type="button" class="btn btn-secondary" data-act="cancel">Cancel</button>
                        <button type="button" class="btn" data-act="ok"></button>
                    </div>
                </div>`;
            document.body.appendChild(dialog);
        }
        dialog.querySelector('.ui-dialog-msg').textContent = message;
        const ok = dialog.querySelector('[data-act="ok"]');
        ok.textContent = okText;
        ok.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');
        dialog.classList.add('open');
        ok.focus();
        return new Promise(resolve => {
            const finish = val => {
                dialog.classList.remove('open');
                dialog.removeEventListener('click', onClick);
                document.removeEventListener('keydown', onKey);
                resolve(val);
            };
            const onClick = e => {
                if (e.target === dialog || e.target.dataset.act === 'cancel') finish(false);
                else if (e.target.dataset.act === 'ok') finish(true);
            };
            const onKey = e => { if (e.key === 'Escape') finish(false); };
            dialog.addEventListener('click', onClick);
            document.addEventListener('keydown', onKey);
        });
    }
    window.uiConfirm = confirmDialog;

    function initConfirmForms() {
        document.addEventListener('submit', e => {
            const form = e.target;
            const msg = form.getAttribute('data-confirm');
            if (!msg || form.dataset.confirmed === 'true') return;
            e.preventDefault();
            e.stopImmediatePropagation();
            confirmDialog(msg, {
                okText: form.getAttribute('data-confirm-ok') || 'Yes, continue',
                danger: form.getAttribute('data-confirm-style') !== 'primary'
            }).then(yes => {
                if (!yes) return;
                form.dataset.confirmed = 'true';
                if (form.requestSubmit) form.requestSubmit(); else form.submit();
            });
        }, true);
    }

    /* ---------- Prevent double submits & show progress ---------- */
    function initSubmitState() {
        document.addEventListener('submit', e => {
            const form = e.target;
            setTimeout(() => {
                if (e.defaultPrevented || form.hasAttribute('data-no-loading')) return;
                const btn = form.querySelector('button[type="submit"], button:not([type])');
                if (!btn || btn.disabled) return;
                btn.dataset.label = btn.innerHTML;
                btn.classList.add('is-loading');
                btn.disabled = true;
                // Re-enable if the page is restored from bfcache
                window.addEventListener('pageshow', () => {
                    btn.disabled = false;
                    btn.classList.remove('is-loading');
                }, { once: true });
            }, 0);
        });
    }

    /* ---------- Show / hide password ---------- */
    function initPasswordToggles() {
        document.querySelectorAll('input[type="password"]').forEach(input => {
            if (input.closest('.password-wrap') || input.hasAttribute('data-no-toggle')) return;
            const wrap = document.createElement('div');
            wrap.className = 'password-wrap';
            input.parentNode.insertBefore(wrap, input);
            wrap.appendChild(input);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'password-toggle';
            btn.textContent = 'Show';
            btn.setAttribute('aria-label', 'Show password');
            btn.addEventListener('click', () => {
                const show = input.type === 'password';
                input.type = show ? 'text' : 'password';
                btn.textContent = show ? 'Hide' : 'Show';
                btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
            });
            wrap.appendChild(btn);
        });
    }

    /* ---------- Gentle reveal-on-scroll ---------- */
    function initReveal() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;
        const items = document.querySelectorAll(
            '.event-card, .hall-detail-card, .info-card, .timeline-item, .faq-item, .food-package-card,' +
            '.feature-box, .service-card, .testimonial-card, .stat-card, .contact-info-card, .about-grid'
        );
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    io.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -40px 0px' });
        items.forEach(el => {
            if (el.getBoundingClientRect().top < window.innerHeight) return; // already visible
            el.classList.add('reveal');
            io.observe(el);
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initNav();
        initTables();
        initAlerts();
        initConfirmForms();
        initSubmitState();
        initPasswordToggles();
        initReveal();
    });
})();
