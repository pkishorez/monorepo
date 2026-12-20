import { Effect } from 'effect';

import { Reviews } from '../../services/reviews/contract/index.js';
import { ReviewsRpc } from '../contract/index.js';

export const reviewsRpcLive = ReviewsRpc.toLayer(
  Effect.gen(function* () {
    const reviews = yield* Reviews;
    return {
      ListReviewed: ({ project, source }) => reviews.list(project, source),
      SetReviewed: ({ project, source, marks }) =>
        reviews.set(project, source, marks),
    };
  }),
);
