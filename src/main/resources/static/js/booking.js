/* ============================================================
   Booking wizard helpers: availability calendar + live totals
   Used by booking-stage1, booking-stage2 and booking-edit.
   ============================================================ */
(function () {
    'use strict';

    const MONTHS_AHEAD = 12;

    function pad(n) { return String(n).padStart(2, '0'); }
    function toISO(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    function parseISO(s) {
        const [y, m, d] = (s || '').split('-').map(Number);
        return y ? new Date(y, m - 1, d) : null;
    }

    /**
     * Availability calendar bound to the hall radios and the date input.
     * options.ignoreDate - a date that should never be shown as booked (the booking being edited)
     */
    function initCalendar(options) {
        const opts = Object.assign({ ignoreDate: '' }, options || {});
        const view = document.getElementById('calendarView');
        const legend = document.getElementById('calendarLegend');
        const dateInput = document.getElementById('bookingDate');
        if (!view || !dateInput) return;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const minMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const maxMonth = new Date(today.getFullYear(), today.getMonth() + MONTHS_AHEAD, 1);
        let shown = new Date(minMonth);
        let booked = [];
        let hall = null;

        const selectedHall = () => document.querySelector('input[name="hall"]:checked');

        function validateDate() {
            const v = dateInput.value;
            if (v && booked.includes(v) && v !== opts.ignoreDate) {
                dateInput.setCustomValidity('This date is already confirmed for ' + hall + '. Please choose another date.');
            } else {
                dateInput.setCustomValidity('');
            }
        }

        function render() {
            if (!hall) {
                view.innerHTML = '<div class="calendar-placeholder">Select a hall above to see its availability.</div>';
                if (legend) legend.style.display = 'none';
                return;
            }
            const year = shown.getFullYear();
            const month = shown.getMonth();
            const firstDay = new Date(year, month, 1).getDay();
            const days = new Date(year, month + 1, 0).getDate();
            const selected = dateInput.value;
            const todayISO = toISO(today);

            let html = '<div class="calendar-toolbar">' +
                `<h4>${shown.toLocaleString('default', { month: 'long', year: 'numeric' })}</h4>` +
                '<div class="calendar-nav">' +
                `<button type="button" data-nav="-1" aria-label="Previous month" ${shown <= minMonth ? 'disabled' : ''}>&#8249;</button>` +
                `<button type="button" data-nav="1" aria-label="Next month" ${shown >= maxMonth ? 'disabled' : ''}>&#8250;</button>` +
                '</div></div><div class="calendar" role="grid">';
            ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(d => { html += `<div class="calendar-header">${d}</div>`; });
            for (let i = 0; i < firstDay; i++) html += '<div class="calendar-day empty" aria-hidden="true"></div>';
            for (let day = 1; day <= days; day++) {
                const date = new Date(year, month, day);
                const iso = toISO(date);
                const past = date < today;
                const isBooked = booked.includes(iso) && iso !== opts.ignoreDate;
                let cls = 'calendar-day';
                if (past) cls += ' disabled';
                else if (isBooked) cls += ' booked';
                if (iso === selected && !past) cls += ' selected';
                if (iso === todayISO) cls += ' today';
                const label = date.toLocaleDateString('default', { weekday: 'long', day: 'numeric', month: 'long' }) +
                    (isBooked ? ' (already booked)' : past ? ' (unavailable)' : '');
                html += `<button type="button" class="${cls}" data-date="${iso}" aria-label="${label}" ${past || isBooked ? 'disabled' : ''}>${day}</button>`;
            }
            html += '</div>';
            view.innerHTML = html;
            if (legend) legend.style.display = 'flex';
        }

        view.addEventListener('click', e => {
            const nav = e.target.closest('[data-nav]');
            if (nav && !nav.disabled) {
                shown = new Date(shown.getFullYear(), shown.getMonth() + Number(nav.dataset.nav), 1);
                render();
                return;
            }
            const day = e.target.closest('[data-date]');
            if (day && !day.disabled) {
                dateInput.value = day.dataset.date;
                validateDate();
                render();
            }
        });

        dateInput.addEventListener('change', () => {
            const d = parseISO(dateInput.value);
            if (d && d >= minMonth) shown = new Date(d.getFullYear(), d.getMonth(), 1);
            validateDate();
            render();
        });

        async function loadHall() {
            const radio = selectedHall();
            if (!radio) { hall = null; render(); return; }
            hall = radio.value;
            view.innerHTML = '<div class="calendar-placeholder">Loading availability…</div>';
            try {
                const res = await fetch('/user/booking/api/booked-dates?hall=' + encodeURIComponent(hall), {
                    headers: { 'Accept': 'application/json' }
                });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                booked = await res.json();
            } catch (err) {
                booked = [];
                view.innerHTML = '<div class="calendar-placeholder">Could not load availability. You can still pick a date above.</div>';
                return;
            }
            validateDate();
            render();
        }

        document.querySelectorAll('input[name="hall"]').forEach(r => r.addEventListener('change', loadHall));

        const initial = parseISO(dateInput.value);
        if (initial && initial >= minMonth) shown = new Date(initial.getFullYear(), initial.getMonth(), 1);
        loadHall();
    }

    /* ---------- Live price total ---------- */
    function initTotal() {
        const out = document.getElementById('totalAmount');
        const people = document.getElementById('peopleCount');
        if (!out || !people) return;
        const fmt = n => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        function price() {
            const radio = document.querySelector('input[name="foodType"]:checked');
            if (radio) return parseFloat(radio.dataset.price) || 0;
            const select = document.querySelector('select[name="foodType"]');
            if (select && select.selectedOptions[0]) return parseFloat(select.selectedOptions[0].dataset.price) || 0;
            return 0;
        }
        function update() {
            const count = parseInt(people.value, 10) || 0;
            const max = parseInt(people.max, 10) || Infinity;
            people.setCustomValidity(count > max ? `Maximum ${max} guests for this booking.` : '');
            out.textContent = fmt(price() * Math.max(count, 0));
        }
        document.querySelectorAll('input[name="foodType"], select[name="foodType"]').forEach(el => el.addEventListener('change', update));
        people.addEventListener('input', update);
        update();
    }

    /* ---------- Guest limit follows the selected hall's capacity ---------- */
    function initCapacity() {
        const people = document.getElementById('peopleCount');
        const hint = document.getElementById('capacityHint');
        if (!people) return;
        function apply() {
            const radio = document.querySelector('input[name="hall"]:checked');
            const cap = radio ? parseInt(radio.dataset.capacity, 10) : parseInt(people.dataset.capacity, 10);
            if (cap > 0) {
                people.max = cap;
                if (hint) hint.textContent = `Maximum ${cap} guests for this hall.`;
            }
            people.dispatchEvent(new Event('input'));
        }
        document.querySelectorAll('input[name="hall"]').forEach(r => r.addEventListener('change', apply));
        apply();
    }

    window.Booking = { initCalendar, initTotal, initCapacity };
})();
