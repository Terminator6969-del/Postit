# PostitZA NodeJS SDK

This is the NodeJS SDK for [PostitZA](https://postitza.com).

You can start by installing the package:

```bash
npm install @postitza/node
```

## Usage
```typescript
import PostitZA from '@postitza/node';
const postitza = new PostitZA('your api key', 'your self-hosted instance (optional)');
```

The available methods are:
- `post(posts: CreatePostDto)` - Schedule a post to PostitZA
- `postList(filters: GetPostsDto)` - Get a list of posts
- `upload(file: Buffer, extension: string)` - Upload a file to PostitZA
- `integrations()` - Get a list of connected channels
- `deletePost(id: string)` - Delete a post by ID

Alternatively you can use the SDK with curl, check the [PostitZA API documentation](https://docs.postitza.com/public-api) for more information.