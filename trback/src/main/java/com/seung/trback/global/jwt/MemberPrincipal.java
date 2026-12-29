package com.seung.trback.global.jwt;

/**
 * JWT에서 꺼낸 인증 사용자 정보. 컨트롤러에서 @AuthenticationPrincipal 로 주입받는다.
 */
public record MemberPrincipal(Long id, String username) {
}
