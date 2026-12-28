export type SearchRecord={id:string;type:string;name:string;detail:string;date:string;status:string;email?:string;amount:number;invoiceId:string};
export type Activity={id:string;action:string;type:string;recordId:string;name:string;at:string};
export type NotificationItem={id:string;title:string;description:string;at:string;href:string};
export function sectionHref(type:string):string;
export function notificationItems(activities:Activity[],records:SearchRecord[],now?:Date):NotificationItem[];

