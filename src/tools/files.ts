import {
  createFileFolderInputSchema,
  fileByIdInputSchema,
  fileDownloadOutputSchema,
  fileOutputSchema,
  filesOutputSchema,
  listFilesInputSchema,
  trashFileInputSchema,
  updateFileInputSchema,
  uploadFileInputSchema,
} from "../schemas.js";
import { type ToolContext } from "./define-tool.js";
import { mutationOptions } from "./idempotency.js";

const FILES_SCOPE =
  "Drive over the API reaches the organization's Team space only, acting for the person behind the credential, who needs a seat. My Drive items answer not found.";

export function registerFileTools({ defineTool, client }: ToolContext): void {
  defineTool({
    name: "shipmail_list_files",
    title: "List Team Files",
    description: `List the files and folders of one Team folder in Drive, folders first, then by name: ready items, and the caller's own uploads still pending. Omit folder_id for the Team root. ${FILES_SCOPE}`,
    inputSchema: listFilesInputSchema,
    outputSchema: filesOutputSchema,
    run: (args) => client.files.list(args),
  });

  defineTool({
    name: "shipmail_get_file",
    title: "Get Team File",
    description: `Fetch one Team file or folder by ID, including one in Trash. ${FILES_SCOPE}`,
    inputSchema: fileByIdInputSchema,
    outputSchema: fileOutputSchema,
    run: async ({ id }) => ({
      file: await client.files.get(id),
    }),
  });

  defineTool({
    name: "shipmail_get_file_download_url",
    title: "Get File Download URL",
    description: `Get a URL that downloads a Team file for 5 minutes. Fetch it without the API key. ${FILES_SCOPE}`,
    inputSchema: fileByIdInputSchema,
    outputSchema: fileDownloadOutputSchema,
    run: async ({ id }) => ({
      download: await client.files.getDownloadUrl(id),
    }),
  });

  defineTool({
    name: "shipmail_create_file_folder",
    title: "Create Team Folder",
    description: `Create a folder in a Team folder, or at the Team root without parent_id. A name already used there gets a numbered suffix. Supply the same idempotency_key on the first call and every retry within 24 hours to avoid duplicate folders. ${FILES_SCOPE}`,
    inputSchema: createFileFolderInputSchema,
    outputSchema: fileOutputSchema,
    idempotentHint: false,
    run: async (args) => ({
      file: await client.files.createFolder(
        { name: args.name, parent_id: args.parent_id },
        mutationOptions(args),
      ),
    }),
  });

  defineTool({
    name: "shipmail_upload_file",
    title: "Upload File to Team",
    description: `Upload a file of at most 2 MB, given as base64, into a Team folder or the Team root. The file counts against the organization's Drive storage. A name already used there gets a numbered suffix, so a retry after an unclear failure can make a second copy: list the folder first. Use the REST API or the SDKs for files up to 2 GB. ${FILES_SCOPE}`,
    inputSchema: uploadFileInputSchema,
    outputSchema: fileOutputSchema,
    run: async (args) => ({
      file: await client.files.upload({
        name: args.name,
        data: Buffer.from(args.content_base64, "base64"),
        content_type: args.content_type,
        parent_id: args.parent_id,
      }),
    }),
  });

  defineTool({
    name: "shipmail_update_file",
    title: "Rename or Move Team Item",
    description: `Rename a Team file or folder, move it to another Team folder (parent_id null moves it to the Team root), or both. A name already used in the destination gets a numbered suffix. ${FILES_SCOPE}`,
    inputSchema: updateFileInputSchema,
    outputSchema: fileOutputSchema,
    idempotentHint: true,
    run: async (args) => {
      const params = {
        ...(args.name === undefined ? {} : { name: args.name }),
        ...(args.parent_id === undefined ? {} : { parent_id: args.parent_id }),
      };
      return { file: await client.files.update(args.id, params, mutationOptions(args)) };
    },
  });

  defineTool({
    name: "shipmail_trash_file",
    title: "Move Team Item to Trash",
    description: `Move a Team file or folder, with the folder's content, to Trash. Trash keeps items 30 days and a person can restore them in Drive; nothing is deleted for good. An item already in Trash is returned as it is. ${FILES_SCOPE}`,
    inputSchema: trashFileInputSchema,
    outputSchema: fileOutputSchema,
    idempotentHint: true,
    run: async (args) => ({
      file: await client.files.trash(args.id, mutationOptions(args)),
    }),
  });
}
