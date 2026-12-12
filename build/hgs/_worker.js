import { createSiteWorker } from '../../workers/create-site-worker.mjs';
import imageMap from './__local/image-map.json' with { type: 'json' };
import queryMap from './__local/query-map.json' with { type: 'json' };
import pageQueryMap from './__local/page-query-map.json' with { type: 'json' };
import typesMap from './__local/types.json' with { type: 'json' };

export default createSiteWorker({ imageMap, queryMap, pageQueryMap, typesMap });
