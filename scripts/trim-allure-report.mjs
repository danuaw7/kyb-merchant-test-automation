/**
 * Hide the parts of the Allure report this project does not use.
 *
 * Allure decides its own navigation: the tabs and the Overview widgets are core
 * UI, and no generate option removes them. So the generated index.html gets a
 * small style block instead. The sidebar is matched on Allure's own data
 * attributes, which are stable, and the three empty Overview widgets are matched
 * on their heading, which CSS cannot do, so those go through a short script. The
 * Overview widgets that lead to a hidden tab go with it, so nothing on the page
 * points somewhere the reader cannot reach.
 *
 * If a future Allure renames any of this, the selectors simply stop matching and
 * the full report comes back. Nothing breaks.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const INDEX = 'apps/kyb_merchant/cypress/reports/allure-report/index.html';
const MARKER = '<!-- trimmed-by-project -->';

const HIDDEN_TABS = ['categories', 'behaviors', 'packages', 'graph', 'timeline'];
const HIDDEN_WIDGETS = ['Trend', 'Environment', 'Executors', 'Categories', 'Features by stories'];

const patch = `${MARKER}
<style>
  ${HIDDEN_TABS.map(tab => `.side-nav__item[data-ga4-param-tab="${tab}"]`).join(',\n  ')},
  .side-nav__footer,
  .side-nav__language { display: none !important; }
</style>
<script>
  (function () {
    var hidden = ${JSON.stringify(HIDDEN_WIDGETS)};
    function trim() {
      document.querySelectorAll('.widget__title').forEach(function (title) {
        // Some titles carry their item count, so match on how the title starts.
        var text = title.textContent.trim();
        var match = hidden.some(function (name) {
          return text.indexOf(name) === 0;
        });
        if (!match) return;

        var widget = title.closest('.widget');
        if (widget) widget.style.display = 'none';
      });
    }
    new MutationObserver(trim).observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    trim();
  })();
</script>
`;

const html = readFileSync(INDEX, 'utf8');

if (!html.includes(MARKER)) {
  writeFileSync(INDEX, html.replace('</head>', `${patch}</head>`));
}
