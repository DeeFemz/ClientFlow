declare const store: {
  getSettings(): import("./business-settings").BusinessSettings;
  saveSettings(input:Record<string,unknown>): import("./business-settings").BusinessSettings;
  read(): {version:number; records: unknown[]};
  change(method:string,type:string,id:string,input:Record<string,unknown>): {version:number; records: unknown[]};
  types: string[];
};
export = store;
