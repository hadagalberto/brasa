import { defineEcConfig } from 'astro-expressive-code';
import { visit } from 'expressive-code/hast';

// Define the hook here so Expressive Code can load it for both fenced
// Markdown blocks and Astro's <Code> component during rendering.
export default defineEcConfig({
  plugins: [
    {
      name: 'brasa-focusable-code',
      hooks: {
        postprocessRenderedBlock({ renderData }) {
          visit(renderData.blockAst, 'element', (node) => {
            if (node.tagName === 'pre') node.properties.tabIndex ??= 0;
          });
        },
      },
    },
  ],
});
