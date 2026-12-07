import {BrasilAdminLogin} from '@/components/brasil-admin-login';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'Entrar — Brasil Burguer',robots:{index:false,follow:false}};
export default function Page(){return <BrasilAdminLogin/>;}
