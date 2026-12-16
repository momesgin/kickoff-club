import { redirect } from 'next/navigation';

/** The join field now opens on Your pools (#209). Old links to /join land there with it open. */
export default function JoinWithCodePage() {
  redirect('/leagues?join=1');
}
