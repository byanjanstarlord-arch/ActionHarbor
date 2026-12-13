import { FullRecord } from '@/components/record-detail';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FullRecord kind="customers" id={id} />;
}
