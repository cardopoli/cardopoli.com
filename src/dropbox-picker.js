import {isOwner} from './owner.js';
import {accessToken} from './inbox.js';
import {createPicker} from './dropbox-picker-core.mjs';
export const dropboxPicker=createPicker({isOwner,accessToken});
