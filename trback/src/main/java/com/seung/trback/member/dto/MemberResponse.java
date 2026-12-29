package com.seung.trback.member.dto;

import com.seung.trback.member.domain.Member;

public record MemberResponse(Long id, String username, String nickname) {

    public static MemberResponse from(Member member) {
        return new MemberResponse(member.getId(), member.getUsername(), member.getNickname());
    }
}
