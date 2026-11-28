/* ============================================================
   Tour Package Registration — client side (jQuery)
   Validates the form, sends it to process.php with AJAX and
   displays the styled receipt returned by the server.
   ============================================================ */

(function ($) {
  'use strict';

  var PACKAGES = {
    himalaya: { name: 'Himalayan Escape', price: 14999, emoji: '🏔️' },
    beach:    { name: 'Coastal Bliss',    price: 11999, emoji: '🌴' },
    heritage: { name: 'Heritage Trail',   price: 13499, emoji: '🏛️' },
    safari:   { name: 'Wildlife Safari',  price: 18999, emoji: '🦁' }
  };

  var ROOMS = {
    shared:  { label: 'Twin sharing', extra: 0 },
    private: { label: 'Private room', extra: 2500 },
    suite:   { label: 'Suite upgrade', extra: 5000 }
  };

  var TAX_RATE = 0.05;
  var inr = new Intl.NumberFormat('en-IN');

  function money(value) { return '₹' + inr.format(value); }

  function todayISO() {
    var d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  function dateValue(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
    var parts = iso.split('-').map(Number);
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (d.getFullYear() !== parts[0] || d.getMonth() !== parts[1] - 1 || d.getDate() !== parts[2]) return null;
    return d;
  }

  function calcTotal() {
    var key = $('input[name="package"]:checked').val();
    var pkg = PACKAGES[key];
    var room = ROOMS[$('#room').val()] || ROOMS.shared;
    var travelers = parseInt($('#travelers').val(), 10);
    if (isNaN(travelers) || travelers < 1) travelers = 1;
    if (!pkg) return 0;
    return Math.round((pkg.price + room.extra) * travelers * (1 + TAX_RATE));
  }

  function updateSummary() {
    var key = $('input[name="package"]:checked').val();
    var pkg = PACKAGES[key];
    var room = ROOMS[$('#room').val()] || ROOMS.shared;
    var travelers = parseInt($('#travelers').val(), 10);
    if (isNaN(travelers) || travelers < 1) travelers = 1;

    $('.package-card').each(function () {
      $(this).toggleClass('selected', $(this).find('input').is(':checked'));
    });

    $('#sumEmoji').text(pkg ? pkg.emoji : '🧳');
    $('#sumPackage').text(pkg ? pkg.name : 'No package selected');
    $('#sumMeta').text(pkg ? ($('input[name="package"]:checked').attr('data-meta') || pkg.name) : 'Choose a package to begin');
    $('#sumTravelers').text(travelers);
    $('#sumRoom').text(room.label);
    $('#sumDate').text(dateValue($('#departure').val()) ? $('#departure').val() : '—');
    $('#sumTotal').text(money(calcTotal()));
  }

  function setError(input, errorId, message) {
    if (errorId) $('#' + errorId).text(message || '');
    if (input) $(input).toggleClass('invalid', !!message);
  }

  function clearErrors() {
    $('.error').text('');
    $('.invalid').removeClass('invalid');
    $('.package-grid').removeClass('invalid');
  }

  function validate() {
    clearErrors();
    var errors = [];

    function check(id, errorId, condition, message) {
      if (!condition) {
        setError(document.getElementById(id), errorId, message);
        errors.push(document.getElementById(id));
      }
    }

    var name = $.trim($('#fullname').val());
    var email = $.trim($('#email').val());
    var phone = $.trim($('#phone').val()).replace(/[\s\-()]/g, '');
    if (phone.indexOf('+91') === 0) {
      phone = phone.slice(3);
    } else if (phone.length === 12 && phone.indexOf('91') === 0) {
      phone = phone.slice(2);
    } else if (phone.length === 11 && phone.indexOf('0') === 0) {
      phone = phone.slice(1);
    }
    var dob = dateValue($('#dob').val());
    var departure = dateValue($('#departure').val());
    var travelers = parseInt($('#travelers').val(), 10);
    var emergency = $.trim($('#emergency').val());

    check('fullname', 'fullnameError', name.length >= 2 && /^[\p{L} .'-]+$/u.test(name), 'Enter your full name (at least 2 characters).');
    check('email', 'emailError', /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), 'Enter a valid email address.');
    check('phone', 'phoneError', /^[6-9]\d{9}$/.test(phone), 'Enter a valid 10-digit Indian mobile number.');

    if (!dob) {
      check('dob', 'dobError', false, 'Select your date of birth.');
    } else {
      var age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
      check('dob', 'dobError', age >= 5 && age <= 100, 'Age must be between 5 and 100 years.');
    }

    if (!$('input[name="package"]:checked').length) {
      $('#packageError').text('Please choose a tour package.');
      $('.package-grid').addClass('invalid');
      errors.push($('input[name="package"]').first()[0]);
    }

    if (!departure) {
      check('departure', 'departureError', false, 'Select a departure date.');
    } else {
      var today = new Date(); today.setHours(0, 0, 0, 0);
      check('departure', 'departureError', departure >= today, 'Departure must be today or a future date.');
    }

    check('travelers', 'travelersError', travelers >= 1 && travelers <= 10, 'Choose between 1 and 10 travellers.');
    check('emergency', 'emergencyError', emergency.length >= 3, 'Enter an emergency contact name and number.');
    check('terms', 'termsError', $('#terms').is(':checked'), 'Please accept the terms to continue.');

    if (errors.length) {
      $(errors[0]).trigger('focus');
      showToast('Please fix the highlighted fields.', true);
      return false;
    }
    return true;
  }

  function showToast(message, isError) {
    var $toast = $('#toast');
    $toast.text(message).toggleClass('error', !!isError).prop('hidden', false);
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(function () { $toast.prop('hidden', true); }, 4200);
  }

  $(function () {
    var $form = $('#registrationForm');
    var $submit = $('#submitBtn');

    // Sensible date limits
    $('#dob').attr('max', todayISO());
    $('#departure').attr('min', todayISO());

    updateSummary();
    $form.on('change input', updateSummary);

    // Keep package card styling working in browsers without :has() support
    $form.on('change', 'input[name="package"]', function () {
      $('.package-card').removeClass('selected');
      $(this).closest('.package-card').addClass('selected');
      $('#packageError').text('');
      $('.package-grid').removeClass('invalid');
    });

    $form.on('submit', function (e) {
      e.preventDefault();
      if (!validate()) return;

      $submit.prop('disabled', true).addClass('is-loading').find('.btn-label').text('Confirming…');

      $.ajax({
        url: $form.attr('action'),
        type: 'POST',
        data: $form.serialize(),
        dataType: 'json',
        timeout: 20000
      }).done(function (response) {
        if (response && response.success) {
          $form.prop('hidden', true);
          $('.summary').prop('hidden', true);
          $('#receipt-output').html(response.receipt);
          $('#success-panel').prop('hidden', false);
          showToast('Registration confirmed! Your receipt is ready.');
          $('html, body').animate({
            scrollTop: $('#registration').offset().top - 90
          }, 400);
        } else {
          var errs = (response && response.errors) || {};
          $.each(errs, function (field, message) {
            var id = field + 'Error';
            if ($('#' + id).length) {
              $('#' + id).text(message);
              $form.find('[name="' + field + '"]').first().addClass('invalid');
            }
          });
          showToast((response && response.message) || 'Please check the highlighted fields.', true);
        }
      }).fail(function (xhr, status) {
        var message = status === 'timeout'
          ? 'The server took too long. Please try again.'
          : 'Could not reach the server. Make sure PHP is running.';
        showToast(message, true);
      }).always(function () {
        $submit.prop('disabled', false).removeClass('is-loading').find('.btn-label').text('Confirm Registration');
      });
    });

    $('#resetBtn').on('click', function () {
      setTimeout(function () {
        clearErrors();
        $('#dob').attr('max', todayISO());
        $('#departure').attr('min', todayISO());
        updateSummary();
      }, 0);
    });

    $('#printBtn').on('click', function () { window.print(); });

    $('#newBtn').on('click', function () {
      $form[0].reset();
      clearErrors();
      $('#success-panel').prop('hidden', true);
      $('#receipt-output').empty();
      $form.prop('hidden', false);
      $('.summary').prop('hidden', false);
      $('#departure').attr('min', todayISO());
      updateSummary();
      $('html, body').animate({ scrollTop: $('#registration').offset().top - 90 }, 350);
      $('#fullname').trigger('focus');
    });
  });
})(jQuery);
