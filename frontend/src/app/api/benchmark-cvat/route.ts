import { NextResponse } from 'next/server';
import benchmarkData from '../../../lib/data/cvat_pilot_benchmark.json';

export async function GET() {
  return NextResponse.json(benchmarkData);
}
