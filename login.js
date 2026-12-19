const form = document.getElementById('login-form');
const username = document.getElementById('username');
const password = document.getElementById('password');
const errorBox = document.getElementById('login-error');
const submitButton = document.getElementById('login-submit');

document.getElementById('toggle-password').addEventListener('click', (event) => {
  const button = event.currentTarget;
  const showing = password.type === 'text';
  password.type = showing ? 'password' : 'text';
  button.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  button.title = showing ? 'Show password' : 'Hide password';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorBox.hidden = true;
  submitButton.disabled = true;
  submitButton.classList.add('is-loading');

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({username: username.value.trim(), password: password.value}),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.message || 'Sign-in failed. Please try again.');
    window.location.replace(new URLSearchParams(window.location.search).get('view') === 'load-cells'
      ? '/?view=load-cells' : '/');
  } catch (error) {
    errorBox.textContent = error.message || 'The dashboard could not be reached. Try again.';
    errorBox.hidden = false;
    submitButton.disabled = false;
    submitButton.classList.remove('is-loading');
    password.focus();
  }
});
