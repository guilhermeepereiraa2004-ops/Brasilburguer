import { BrasilAdmin } from "@/components/brasil-admin";
import {headers} from 'next/headers';
import {redirect} from 'next/navigation';
import {brasilAdminSession} from '@/lib/brasil-auth';
import {brasilRequestPolicy} from '@/lib/brasil-request-policy';
export const dynamic='force-dynamic';
export default async function AdminPage(){
  const incoming=await headers(),host=incoming.get('host')??'';
  const policy=brasilRequestPolicy(new Request(`http://${host||'invalid'}/admin`,{headers:incoming}));
  if(!policy.allowed)redirect('/admin/login');
  if(!policy.local&&!(await brasilAdminSession(incoming)))redirect('/admin/login');
  return <BrasilAdmin canLogout={!policy.local}/>;
}
