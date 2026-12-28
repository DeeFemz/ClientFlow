type ReportRecord={id:string;type:string;name:string;amount:number;date:string;clientId:string;projectId:string;invoiceId:string;status:string;progress?:number};
declare const reporting:{summarize(records:ReportRecord[],year:number):{
  year:number;revenue:number;expenses:number;outstanding:number;
  monthly:{month:number;revenue:number;expenses:number}[];
  clients:{id:string;name:string;revenue:number;outstanding:number}[];
  projects:{id:string;name:string;status:string;progress:number;invoiced:number}[];
}};
export = reporting;
