# Users and access

Your role determines what you can do. Permissions determine which dashboards and alerts you can use.

## Roles

| Role | Access |
| --- | --- |
| Admin | Manages all resources, connections, users, and permissions |
| Editor | Creates dashboards and alerts; edits assigned resources with Edit access |
| Viewer | Reads assigned dashboards and alerts |

Editors receive Edit access to resources they create. An Administrator can change that access later. Editors can remove their own resources while they retain Edit access.

Every signed-in user can use available data sources and run queries. Only Administrators manage connection settings. Notifications follow alert access automatically.

## Add a user

Open **Users → Add user**, enter the account details, choose a role, and set a password. When editing an account, leave the password blank to keep the existing password.

New non-Admin accounts need permissions to see existing dashboards and alerts. Editors can create new resources even before existing resources are assigned.

## Assign permissions

Open a user's action menu and choose **Permissions**. Set dashboard and alert access separately:

- **No access** hides existing resources.
- **Selected resources** assigns access to specific resources.
- **All resources** applies to current and future resources.

Choose View or Edit where available. Viewers remain read-only, and Administrators always have full access. Folders do not assign access automatically.

Saving permissions signs the user out so the new access takes effect at their next sign-in. Disabling an account also ends its sessions. The application prevents you from removing your own administrative access or leaving the installation without an active Administrator.

## What permissions cover

Dashboard and alert permissions do not restrict access to the underlying data sources. All signed-in users can query those sources. If separate groups must not access the same data, discuss the deployment requirements with your administrator.
