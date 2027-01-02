// Minimal theme helper kept for public/blog-editor.html.
(function () {
  function applyThemeColorMeta(theme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = theme === 'dark' ? '#121212' : '#ffffff';
  }

  var savedTheme;
  try {
    savedTheme = localStorage.getItem('theme');
  } catch (_) {}
  var prefersDark =
    window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var initialTheme =
    savedTheme === 'light' || savedTheme === 'dark'
      ? savedTheme
      : prefersDark
        ? 'dark'
        : 'light';
  document.documentElement.setAttribute('data-theme', initialTheme);
  applyThemeColorMeta(initialTheme);

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('theme-toggle');
    if (!btn) return;

    function updateButton(theme) {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.setAttribute(
        'aria-label',
        theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
      );
      btn.setAttribute('title', theme === 'dark' ? 'Light mode' : 'Dark mode');
    }

    updateButton(document.documentElement.getAttribute('data-theme') || 'light');

    btn.addEventListener('click', function () {
      var next =
        document.documentElement.getAttribute('data-theme') === 'dark'
          ? 'light'
          : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      applyThemeColorMeta(next);
      try {
        localStorage.setItem('theme', next);
      } catch (_) {}
      updateButton(next);
    });
  });
})();
