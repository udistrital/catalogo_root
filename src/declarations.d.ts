declare module '*.html' {
  const content: string;
  export default content;
}
declare const System: { import(name: string): Promise<any> };
