declare var module: any;
declare var exports: any;
declare var require: any;
declare var env: {
  getUserVariables?: () => Record<string, string>;
  userVariables?: Record<string, string>;
  appVersion?: string;
  os?: string;
  lang?: string;
} | undefined;

declare module "axios" {
  const axios: any;
  export default axios;
}

declare module "cheerio" {
  export function load(html: string): any;
}

declare module "crypto-js" {
  const CryptoJS: any;
  export default CryptoJS;
}

declare module "dayjs" {
  const dayjs: any;
  export default dayjs;
}

declare module "he" {
  const he: any;
  export default he;
}
