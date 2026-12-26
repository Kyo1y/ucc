export type DriveResponse<T> = {
    ok: true, res: T
} | {
    ok: false, res: unknown
};

type DriveError = {  
    status: number, 
    message: string, 
    reason?: string 
};

type PermissionsResult = Array<DriveResponse<{ email: string, permissionId: string }>>

export interface DriveResultMap {
    upload: string,
    createProjectFolder: string,
    trash: 'success',
    share: PermissionsResult,
    updatePermissions: PermissionsResult,
    removePermissions: PermissionsResult,
    getFile: {
       id: string, name: string, mimeType: string, size: number | null,
       parents: string[], webViewLink: string, trashed: boolean
     } 
};

export type DriveAction = keyof DriveResultMap;
