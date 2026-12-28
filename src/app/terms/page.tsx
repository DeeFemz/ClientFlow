import {InformationPage} from "@/components/information-page";
const sections:[string,string][]=[
["1. Introduction","These draft terms describe the proposed use of ClientFlow, a workspace for managing client business records. The service operator is [legal identity to be confirmed]."],
["2. Acceptance of terms","The applicable version and effective date are [to be confirmed]. A future registration process should present these terms for active acceptance before creating an account."],
["3. Account registration","Account registration is planned. Eligibility, account ownership and registration requirements will be confirmed before launch."],
["4. User responsibilities","Users should provide accurate information, keep business records up to date and ensure they have permission to enter client information."],
["5. Business information and data","Businesses remain responsible for the information they enter. The current local workspace stores records on the computer running the application. Hosted storage arrangements are [to be confirmed]."],
["6. Client and project management","ClientFlow provides tools to organise client details, projects and tasks. Users should verify the accuracy of entries and deadlines."],
["7. Invoices and payments","Invoice and payment records are for business tracking. Users should verify amounts and payment status independently. Payment processing terms are [to be confirmed]."],
["8. Subscription plans and billing","Plan selection currently records a local preference. Prices, billing intervals, renewal and cancellation terms are [to be confirmed] before paid subscriptions launch."],
["9. Free and paid features","The features available under each plan will be described in the applicable plan details once commercial terms are confirmed."],
["10. Acceptable use","Use the service lawfully and avoid submitting content you are not entitled to use or interfering with other users’ work."],
["11. Data security","The current application is a local workspace. Operational responsibilities and safeguards for any hosted service are [to be confirmed]."],
["12. Service availability","Availability, maintenance arrangements and support commitments for a hosted service are [to be confirmed]."],
["13. Account suspension","Conditions and procedures for suspension will be defined before hosted accounts are offered."],
["14. Account termination","Account termination, export options and record retention arrangements are [to be confirmed]. The current local application does not provide account termination."],
["15. Intellectual property","ClientFlow branding and software rights belong to their respective rights holders. Licensing terms are [to be confirmed]."],
["16. Limitation of liability","Any limitations and exclusions require legal review and must be determined under applicable law before publication."],
["17. Changes to these terms","The process for notifying users of changes and obtaining any required acceptance is [to be confirmed]."],
["18. Governing law","Governing law and dispute resolution jurisdiction are [to be confirmed]."],
["19. Contact information","Questions about these terms may be directed to [operator contact details to be confirmed]."]
];
export default function Page(){return <InformationPage title="Terms and conditions" sections={sections} draft/>;}

