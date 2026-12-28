export type BusinessSettings = {
  name:string;
  email:string;
  phone:string;
  address:string;
  logo:string;
  currency:"NGN";
  defaultTaxRateBps:number;
  preferredPlan:"free"|"starter"|"professional"|"business";
};
export const defaultBusinessSettings:BusinessSettings = {
  name:"My business",email:"",phone:"",address:"",logo:"",currency:"NGN",defaultTaxRateBps:0,preferredPlan:"free"
};
