import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { compile } from 'vue';

// A newline inside a quoted Vue expression once left the stock page blank.
for (const page of ['index', 'catalog', 'profile', 'reports']) {
  test(page + '.html compiles as a Vue template', async () => {
    const html = await readFile(new URL('../public/' + page + '.html', import.meta.url), 'utf8');
    const [, template] = html.match(/<div id="app" v-cloak>([\s\S]*)<\/div>\s*<script/);
    compile(template);
  });
}
