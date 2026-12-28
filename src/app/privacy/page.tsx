import {InformationPage} from "@/components/information-page";
const sections:[string,string][]=[
["Overview","This draft describes the current local ClientFlow workspace and identifies details that must be confirmed before public launch. The responsible operator is [legal identity to be confirmed]."],
["Information collected","The workspace can contain client contact details, projects, tasks, invoices, payments, expenses and activity history. The browser can also store display preferences."],
["Account information","The local profile may contain a name, email, phone number and picture. These settings are stored in the browser and do not create an authenticated account."],
["Business and client information","Information entered in business records is used to display and organise the workspace. Businesses should enter only information they are authorised to use."],
["Payment information","The workspace records invoice amounts and payment references. Payment processor arrangements and any future collection of payment details are [to be confirmed]."],
["How information is used","Information supports the workspace views, reports, search, reminders and local preferences. The purposes and legal bases for a hosted service are [to be confirmed]."],
["Data storage","Business records are stored in a local workspace file on the computer running the application. Profile and appearance preferences are stored in the browser. Hosting and transfer locations for a future service are [to be confirmed]."],
["Data protection","Users should consider who can access the computer and its files. Details of hosted service safeguards are [to be confirmed]."],
["Third-party integrations","No third-party payment processing is established by this local workspace. Any future providers and their roles are [to be confirmed]."],
["Cookies and related technologies","ClientFlow uses browser local storage for appearance, profile preferences and notification read status. Any additional cookies or analytics for a hosted service are [to be confirmed]."],
["Data retention","Local records remain in the workspace file until changed or removed through the application. Retention periods, backups and financial record obligations for a hosted service are [to be confirmed]."],
["Deletion requests","A hosted account deletion service is not currently available. The request process and any applicable retention exceptions are [to be confirmed]."],
["Your rights","Available privacy rights depend on applicable law and the circumstances. The process for requesting access, correction or deletion and contacting a regulator is [to be confirmed]."],
["Contact information","Privacy questions can be directed to [privacy contact details to be confirmed]."]
];
export default function Page(){return <InformationPage title="Privacy policy" sections={sections} draft/>;}

