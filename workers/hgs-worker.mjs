import { createSiteWorker } from './create-site-worker.mjs';
import imageMap from '../build/hgs/__local/image-map.json' with { type: 'json' };
import queryMap from '../build/hgs/__local/query-map.json' with { type: 'json' };
import pageQueryMap from '../build/hgs/__local/page-query-map.json' with { type: 'json' };
import typesMap from '../build/hgs/__local/types.json' with { type: 'json' };

export default createSiteWorker({ imageMap, queryMap, pageQueryMap, typesMap });
