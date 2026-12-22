const pages=['dawndotcom','GeoEnglish','arynewsasia','etribune','PakistanCricketBoard','TheCurrentPK']
const username=['dawn_dot_com','geonewsdottv','tribunepk','pakistan_cricket','divamagazinepakistan','thecurrentpk']
export const sources={
 Facebook:{pages,actor:'apify~facebook-posts-scraper',cap:'0.75',input:{startUrls:pages.map(n=>({url:'https://www.facebook.com/'+n+'/'})),resultsLimit:24,onlyPostsNewerThan:'7 days'}},
 Instagram:{pages:username,actor:'apify~instagram-post-scraper',cap:'0.30',input:{username,resultsLimit:24,skipPinnedPosts:true,onlyPostsNewerThan:'7 days'}}
}
