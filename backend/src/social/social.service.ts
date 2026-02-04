


import { Injectable, NotFoundException, Logger, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto, RepostDto } from './dto/social.dto';
import { AdsService } from '../ads/ads.service';
import { AiService } from '../ai/ai.service';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SocialService {
  private readonly logger = new Logger(SocialService.name);

  constructor(
      private prisma: PrismaService,
      private adsService: AdsService,
      private aiService: AiService
  ) {}

  async createPost(userId: string, dto: CreatePostDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    // Ghost Check
    if (dto.ghostIdentityId) {
        const ghost = await this.prisma.ghostIdentity.findUnique({ where: { id: dto.ghostIdentityId } });
        if (!ghost || ghost.userId !== userId) throw new ForbiddenException('Invalid Ghost Identity');
        
        // Patron Check (Double check at point of post)
        const patronage = user.patronage as any;
        if (!patronage?.isActivePatron) {
            throw new ForbiddenException('Patron status required to post as Ghost.');
        }
    }

    const config = await this.prisma.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
    const socialConfig = (config?.socialConfig as any) || {};

    const limit = user.role === 'creator' || (user.patronage as any)?.isActivePatron 
        ? (socialConfig.patronCharacterLimit || 4000) 
        : (socialConfig.standardCharacterLimit || 280);

    if (dto.content.length > limit) {
        throw new Error(`Content exceeds character limit of ${limit}`);
    }

    // Determine Type (POST or REPLY)
    const type = dto.replyToId ? 'REPLY' : 'POST';
    const referenceId = dto.replyToId || undefined;

    const post = await this.prisma.post.create({
        data: {
            userId,
            type,
            content: dto.content,
            mediaId: dto.mediaId,
            mediaType: dto.mediaType,
            referenceId, // Used for Reply Parent
            ghostIdentityId: dto.ghostIdentityId || null, // Link Ghost
            views: 0,
            likes: 0,
            reposts: 0,
            comments: 0
        },
        include: {
            user: { select: { id: true, name: true, avatar: true, role: true } },
            ghostIdentity: true // Return created ghost link
        }
    });

    // If it's a reply, increment comment count on parent
    if (referenceId) {
        await this.prisma.post.update({
            where: { id: referenceId },
            data: { comments: { increment: 1 } }
        });
    }

    // --- CORTEX MENTION HOOK ---
    if (dto.content.includes('@Cortex')) {
        this.handleCortexMention(post.id, userId, dto.content);
    }

    return this.mapPostToActivity(post);
  }

  private async handleCortexMention(postId: string, userId: string, content: string) {
      // 1. Fetch Context (Last 10 public posts from feed to give context)
      // Only generic public context, no private data
      const contextPosts = await this.prisma.post.findMany({
          where: { type: 'POST', ghostIdentityId: null }, // Exclude ghost posts from context for privacy
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { content: true, user: { select: { name: true } } }
      });
      
      const contextString = contextPosts.map(p => `${p.user.name}: ${p.content}`).join('\n');
      
      // 2. Generate Response
      const prompt = `
        System: You are Cortex, the AI wit of Shellff Music. 
        Context: The user posted: "${content}". 
        Recent Feed Activity for context: 
        ${contextString}
        
        Task: Reply to the user's post. Keep it relevant to music, the platform, or their query. Be concise and slightly witty. Do not mention admin data.
      `;
      
      const responseText = await this.aiService.getAiResponse(prompt);

      // 3. Post Reply
      // Assuming a dedicated system user 'u-cortex' exists or creating one on fly
      let cortexUser = await this.prisma.user.findUnique({ where: { email: 'cortex@shellff.com' } });
      if (!cortexUser) {
          // Create dummy cortex user if missing
           cortexUser = await this.prisma.user.create({
               data: {
                   email: 'cortex@shellff.com',
                   name: 'Shellff Cortex',
                   password: 'hash',
                   role: 'admin',
                   avatar: 'https://ui-avatars.com/api/?name=Cortex&background=9B5DE5&color=fff',
                   sci: 'SCI-AI-001'
               }
           });
      }

      await this.prisma.post.create({
          data: {
              userId: cortexUser.id,
              type: 'REPLY',
              content: responseText,
              referenceId: postId,
              views: 0, likes: 0, reposts: 0, comments: 0
          }
      });
  }

  async repost(userId: string, dto: RepostDto) {
      const original = await this.prisma.post.findUnique({ where: { id: dto.referenceId } });
      if (!original) throw new NotFoundException('Original post not found');

      // If content is provided, it's a Quote. Otherwise a Repost.
      const type = dto.content ? 'QUOTE' : 'REPOST';

      const post = await this.prisma.post.create({
          data: {
              userId,
              type,
              content: dto.content,
              referenceId: dto.referenceId,
              mediaId: original.mediaId, // Inherit media if quote? Or null. Let's inherit for now if it's a direct repost
              mediaType: original.mediaType
          },
          include: {
              user: { select: { id: true, name: true, avatar: true, role: true } },
              reference: { include: { user: true, ghostIdentity: true } }, // Include original author + ghost info
              ghostIdentity: true
          }
      });

      // Update counters on original
      await this.prisma.post.update({
          where: { id: dto.referenceId },
          data: { reposts: { increment: 1 } }
      });

      return this.mapPostToActivity(post);
  }

  async getFeed(userId: string, type: string) {
      const config = await this.prisma.systemConfig.findUnique({ where: { key: 'GLOBAL' } });
      const adFrequency = (config?.socialConfig as any)?.adFrequency || 7;
      
      // 1. Fetch User Context for Algo
      const user = await this.prisma.user.findUnique({
          where: { id: userId },
          include: { 
              listeningHistory: { take: 20, orderBy: { playedAt: 'desc' }, include: { track: true } } 
          }
      });

      const feedFilters: any = {
           type: { in: ['POST', 'REPOST', 'QUOTE', 'RELEASE'] }
      };
      
      // TODO: Filter by 'following' if type === 'following'
      
      // 2. Get Pool of Candidates
      const posts = await this.prisma.post.findMany({
          where: feedFilters,
          take: 50, // Reduced take for injection
          orderBy: { createdAt: 'desc' },
          include: {
              user: { select: { id: true, name: true, avatar: true, role: true, sci: true } },
              reference: { include: { user: { select: { id: true, name: true, avatar: true } }, ghostIdentity: true } },
              ghostIdentity: true // Include ghost data
          }
      });

      const feedActivities = posts.map(p => this.mapPostToActivity(p));

      // 3. Inject Ads
      // Fetch some ads relevant to user
      const ads = await this.adsService.getCampaigns('u-system'); // Mock: fetch global active campaigns
      const activeAds = ads.filter(a => a.status === 'ACTIVE' && a.format === 'DISPLAY');
      
      const mixedFeed = [];
      let adIndex = 0;

      for (let i = 0; i < feedActivities.length; i++) {
          mixedFeed.push(feedActivities[i]);
          
          if ((i + 1) % adFrequency === 0 && activeAds.length > 0) {
              const ad = activeAds[adIndex % activeAds.length];
              const creative = ad.creatives[0];
              if (creative) {
                  // Map Campaign to Activity type PROMOTED
                  mixedFeed.push({
                      id: `ad-inject-${Date.now()}-${i}`,
                      type: 'PROMOTED',
                      userId: ad.advertiserId,
                      userName: 'Sponsored', // Or fetch advertiser name
                      userAvatar: creative.assetUrl, // Use asset or generic icon
                      timestamp: new Date().toISOString(),
                      content: creative.body,
                      mediaAttachment: {
                          id: creative.id,
                          title: creative.headline || ad.name,
                          artist: 'Promoted',
                          type: 'IMAGE', // Fallback
                          coverArt: creative.assetUrl,
                          albumArt: creative.assetUrl
                      },
                      promotedMeta: {
                          campaignId: ad.id,
                          clickUrl: creative.clickUrl,
                          headline: creative.headline,
                          ctaText: 'Learn More'
                      }
                  });
                  adIndex++;
              }
          }
      }

      return mixedFeed;
  }

  async getPostDetails(id: string) {
      const mainPost = await this.prisma.post.findUnique({
          where: { id },
          include: {
              user: { select: { id: true, name: true, avatar: true, role: true, sci: true } },
              reference: { include: { user: { select: { id: true, name: true, avatar: true } }, ghostIdentity: true } },
              ghostIdentity: true
          }
      });
      
      if (!mainPost) throw new NotFoundException('Post not found');

      // Fetch Parent (if exists and is a REPLY)
      let parentActivity = undefined;
      if (mainPost.type === 'REPLY' && mainPost.referenceId) {
           const parent = await this.prisma.post.findUnique({
              where: { id: mainPost.referenceId },
              include: {
                  user: { select: { id: true, name: true, avatar: true, role: true } },
                  ghostIdentity: true
              }
           });
           if (parent) parentActivity = this.mapPostToActivity(parent);
      }

      // Fetch Replies
      const replies = await this.prisma.post.findMany({
          where: { referenceId: id, type: 'REPLY' },
          orderBy: { createdAt: 'asc' },
          include: {
              user: { select: { id: true, name: true, avatar: true, role: true } },
               reference: { include: { user: { select: { id: true, name: true, avatar: true } }, ghostIdentity: true } },
               ghostIdentity: true
          }
      });

      return {
          main: this.mapPostToActivity(mainPost),
          parent: parentActivity,
          replies: replies.map(r => this.mapPostToActivity(r))
      };
  }

  async trackView(postId: string) {
      try {
        await this.prisma.post.update({
            where: { id: postId },
            data: { views: { increment: 1 } }
        });
        return { success: true };
      } catch (e) {
          // Swallow error if post deleted
          return { success: false };
      }
  }

  // --- Search & Discovery ---
  async search(query: string) {
      if (!query) return { top: [], latest: [], people: [] };
      
      // Exclude ghosts from generic public search to prevent easy mapping?
      // Or include them. Let's include for now.
      const posts = await this.prisma.post.findMany({
          where: { content: { contains: query, mode: 'insensitive' } },
          take: 20,
          orderBy: { createdAt: 'desc' },
          include: { user: true, ghostIdentity: true }
      });
      
      const users = await this.prisma.user.findMany({
          where: { name: { contains: query, mode: 'insensitive' } },
          take: 5
      });
      
      return {
          top: posts.slice(0, 5).map(p => this.mapPostToActivity(p)),
          latest: posts.map(p => this.mapPostToActivity(p)),
          people: users.map(u => ({ id: u.id, name: u.name, avatar: u.avatar }))
      };
  }
  
  async getWhoToFollow(userId: string) {
      // Mock Recommendation: Newest Creators or popular
      // In prod: Graph analysis
      const creators = await this.prisma.user.findMany({
          where: { role: 'creator', id: { not: userId } },
          take: 3,
          orderBy: { createdAt: 'desc' } // Newest
      });
      
      return creators.map(c => ({
          name: c.name,
          handle: `@${c.name.replace(/\s+/g, '').toLowerCase()}`,
          img: c.avatar,
          id: c.id
      }));
  }

  // --- Helper Mapper ---
  private mapPostToActivity(post: any) {
      // Need to resolve Media Attachment if exists
      let mediaAttachment = undefined;
      if (post.mediaId) {
          mediaAttachment = {
              id: post.mediaId,
              title: post.mediaType === 'TRACK' ? 'Attached Track' : 'Attached Album', 
              artist: post.user.name,
              type: post.mediaType,
              // Frontend will handle lazy loading details if needed, or we could join track table
          };
      }

      const referenceActivity = post.reference ? this.mapPostToActivity(post.reference) : undefined;
      
      // Ghost Logic Masking
      let displayId = post.userId;
      let displayName = post.user.name;
      let displayAvatar = post.user.avatar;
      let displayHandle = post.user.handle; // Assuming handle exists on user
      let isGhost = false;

      if (post.ghostIdentity) {
          displayId = post.ghostIdentity.id; // Hide real User ID
          displayName = post.ghostIdentity.displayName;
          displayAvatar = post.ghostIdentity.avatar;
          displayHandle = post.ghostIdentity.handle;
          isGhost = true;
      }

      return {
          id: post.id,
          type: post.type, // POST, REPOST, QUOTE, REPLY
          userId: displayId,
          userName: displayName,
          userAvatar: displayAvatar,
          handle: displayHandle,
          timestamp: post.createdAt.toISOString(), 
          content: post.content,
          referenceActivity,
          mediaAttachment,
          isGhost, // Flag for frontend to disable profile links
          stats: {
              views: post.views,
              likes: post.likes,
              reposts: post.reposts,
              comments: post.comments
          }
      };
  }
}
