// Payment gateway form: input formatting + inline validation
document.addEventListener('DOMContentLoaded', function () {
    const form = document.getElementById('paymentForm');
    if (!form) return;

    const cardNumber = document.getElementById('cardNumber');
    const cardName = document.getElementById('cardName');
    const expiry = document.getElementById('expiryDate');
    const cvv = document.getElementById('cvv');
    const payButton = document.getElementById('payButton');

    cardNumber.setAttribute('inputmode', 'numeric');
    cardNumber.setAttribute('autocomplete', 'cc-number');
    cardName.setAttribute('autocomplete', 'cc-name');
    expiry.setAttribute('inputmode', 'numeric');
    expiry.setAttribute('autocomplete', 'cc-exp');
    cvv.setAttribute('inputmode', 'numeric');
    cvv.setAttribute('autocomplete', 'cc-csc');

    const clear = el => el.setCustomValidity('');

    cardNumber.addEventListener('input', e => {
        const digits = e.target.value.replace(/\D/g, '').substring(0, 16);
        e.target.value = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
        clear(cardNumber);
    });

    expiry.addEventListener('input', e => {
        let v = e.target.value.replace(/\D/g, '').substring(0, 4);
        if (v.length >= 3) v = v.substring(0, 2) + '/' + v.substring(2);
        e.target.value = v;
        clear(expiry);
    });

    cvv.addEventListener('input', e => {
        e.target.value = e.target.value.replace(/\D/g, '').substring(0, 3);
        clear(cvv);
    });

    cardName.addEventListener('input', e => {
        e.target.value = e.target.value.toUpperCase();
        clear(cardName);
    });

    function validate() {
        const digits = cardNumber.value.replace(/\s/g, '');
        if (digits.length !== 16) {
            cardNumber.setCustomValidity('Enter the 16-digit card number.');
            return cardNumber;
        }
        if (cardName.value.trim().length < 3) {
            cardName.setCustomValidity('Enter the name shown on the card.');
            return cardName;
        }
        const m = /^(\d{2})\/(\d{2})$/.exec(expiry.value);
        const now = new Date();
        const yy = now.getFullYear() % 100;
        const mm = now.getMonth() + 1;
        if (!m || +m[1] < 1 || +m[1] > 12) {
            expiry.setCustomValidity('Use the MM/YY format, e.g. 08/28.');
            return expiry;
        }
        if (+m[2] < yy || (+m[2] === yy && +m[1] < mm)) {
            expiry.setCustomValidity('This card has expired.');
            return expiry;
        }
        if (cvv.value.length !== 3) {
            cvv.setCustomValidity('Enter the 3-digit security code.');
            return cvv;
        }
        return null;
    }

    form.addEventListener('submit', e => {
        const invalid = validate();
        if (invalid) {
            e.preventDefault();
            invalid.reportValidity();
            invalid.focus();
            return;
        }
        // Valid: app.js shows the spinner and prevents double submission.
        payButton.setAttribute('aria-busy', 'true');
    });
});
