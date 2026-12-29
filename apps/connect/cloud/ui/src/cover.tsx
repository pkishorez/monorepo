import { renderToStaticMarkup } from 'react-dom/server';
import { Loader } from '@kestack/web-platform/ui/components/loader';
import { CoverFoot } from './actor-cloud-ui/view/shared/index.ts';

export const markReload = `if(performance.getEntriesByType('navigation')[0]?.type==='reload')document.documentElement.dataset.covered=''`;

export const drawnCover = () =>
  renderToStaticMarkup(
    <div className="hidden h-full in-data-covered:block">
      <Loader
        isLoading
        startsShown
        label="Opening Connect"
        around={<CoverFoot />}
      >
        {null}
      </Loader>
    </div>,
  );
