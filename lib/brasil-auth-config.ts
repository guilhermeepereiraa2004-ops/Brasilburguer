import {betterAuth,type BetterAuthOptions} from 'better-auth';
import {username} from 'better-auth/plugins/username';
type Options={baseURL?:string;trustedOrigins?:string[];provision?:boolean;secure?:boolean};
export function brasilAuthOptions(database:BetterAuthOptions['database'],secret:string,options:Options={}):BetterAuthOptions{
  return {appName:'Brasil Burguer',database,secret,baseURL:options.baseURL,basePath:'/api/brasil/auth',trustedOrigins:options.trustedOrigins,
    emailAndPassword:{enabled:true,disableSignUp:!options.provision,autoSignIn:false,minPasswordLength:12,maxPasswordLength:128},
    user:{modelName:'brasil_auth_user'},account:{modelName:'brasil_auth_account'},verification:{modelName:'brasil_auth_verification'},
    session:{modelName:'brasil_auth_session',expiresIn:43200,updateAge:1800,cookieCache:{enabled:false}},
    rateLimit:{enabled:true,storage:'database',modelName:'brasil_auth_rate_limit',window:60,max:60,customRules:{'/sign-in/username':{window:60,max:5},'/sign-in/email':{window:60,max:5},'/change-password':{window:60,max:5}}},
    advanced:{cookiePrefix:'brasil-burguer',useSecureCookies:options.secure??true},
    plugins:[username({minUsernameLength:3,maxUsernameLength:40})]};
}
export function createBrasilAuth(database:BetterAuthOptions['database'],secret:string,options:Options={}){
  return betterAuth({...brasilAuthOptions(database,secret,options),plugins:[username({minUsernameLength:3,maxUsernameLength:40})]});
}
