// File System Access permission methods are not yet in the standard DOM lib.
export {};

declare global {
	interface FileSystemHandlePermissionDescriptor {
		mode?: "read" | "readwrite";
	}

	interface Window {
		showDirectoryPicker(options?: {
			id?: string;
			mode?: "read" | "readwrite";
		}): Promise<FileSystemDirectoryHandle>;
	}

	interface FileSystemHandle {
		queryPermission?(
			descriptor?: FileSystemHandlePermissionDescriptor,
		): Promise<PermissionState>;
		requestPermission?(
			descriptor?: FileSystemHandlePermissionDescriptor,
		): Promise<PermissionState>;
	}
}
