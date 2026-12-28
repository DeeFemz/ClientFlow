# Current storage

Business records, settings, activity and the invoice sequence are stored in the local workspace JSON file. The business logo is stored as a data URL inside settings. The browser stores appearance, profile picture, profile details, notification read state and navigation preferences in local storage.

Client documents, project attachments, task attachments and invoice document uploads are not implemented as persistent file objects. Invoice printing renders the invoice from existing business data.

The Phase 4 preparation tool copies the JSON source into a new snapshot directory. The backup includes any embedded logo data. No hosted storage buckets or file transfers have been created. The draft business schema retains the existing logo value in `business_settings.logo_data_url`.

