import { NextRequest } from 'next/server';
import { handleReviewDecision } from '../../../../../lib/server/review-decision';

export async function POST(req: NextRequest) {
  return handleReviewDecision(req, 'polygon');
}
